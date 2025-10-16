import { DataManager } from "./DataManager";
import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	ResultTooLargeError,
	NotFoundError,
} from "./IInsightFacade";
import fs from "fs-extra";

const DATA_DIR = __dirname + "/../../data";

export default class InsightFacade implements IInsightFacade {
	// require id to be a non-empty string without underscores
	//         content to be a non-empty string of base64 zip file
	//         kind to be either InsightDatasetKind.Sections or InsightDatasetKind.Rooms
	// return promise object that contains an array of ids of all currently added datasets
	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		await fs.ensureDir(DATA_DIR);
		if (!this.isIdValid(id)) {
			throw new InsightError(`Invalid dataset id: ${id}`);
		}
		if (!this.isContentValid(content)) {
			throw new InsightError(`Invalid dataset content`);
		}
		if (await this.idExists(id)) {
			throw new InsightError(`Dataset with id '${id}' already exists`);
		}

		try {
			const manager = new DataManager(id, kind, 0);
			await manager.readZip(content);
			return await this.addToMemory(manager);
		} catch (err: any) {
			throw new InsightError(`Failed to add dataset: ${err.message || err}`);
		}
	}

	// require id to be a non-empty string without underscores
	// return promise object that contains the id of the removed dataset
	// throw NotFoundError when id doesn't exist
	// throw InsightError when id is invalid or cannot be removed for any reason
	public async removeDataset(id: string): Promise<string> {
		if (!this.isIdValid(id)) {
			throw new InsightError(`Invalid dataset id: ${id}`);
		}

		await fs.ensureDir(DATA_DIR);
		const path = `${DATA_DIR}/${id}.json`;

		if (!(await this.idExists(id))) {
			throw new NotFoundError(`Dataset with id '${id}' not found`);
		}

		try {
			await fs.remove(path);
			return id;
		} catch (err: any) {
			throw new InsightError(`Failed to remove dataset: ${err.message || err}`);
		}
	}

	// require query
	// return promise object that contains an array of query results
	// throw InsightError when query is invalid or when the result too large
	public async performQuery(query: unknown): Promise<InsightResult[]> {
		const theQuery: any = this.validateAndParseQuery(query);
		if (!query || query === null || query === "" || typeof query !== "object") {
			//Copilot suggested !query condition
			throw new InsightError("Query is null or empty");
		}
		const queryObject: object = query as object;
		if (!query.hasOwnProperty("WHERE") || !query.hasOwnProperty("OPTIONS")) {
			//Copilot suggested conditions
			throw new InsightError("Query is missing WHERE or OPTIONS");
		}
		if (Object.keys(query).length !== 2) {
			//Copilot suggested condition
			throw new InsightError("Query has extra properties");
		}
		// Check if the dataset exists
		const datasetList = await this.listDatasets();

		const queryWhere: object = theQuery.WHERE;
		const queryOptions: object = theQuery.OPTIONS;
		const thisSet = this.getDatasetIdFromQuery(theQuery);
		const DATA_DIR = __dirname + "/../../data" + "/" + thisSet + ".json";
		let dataObjects: object[] = [];
		try {
			dataObjects = JSON.parse(fs.readFileSync(DATA_DIR, "utf-8"));
		} catch (err) {
			throw new InsightError("Dataset not found");
		}
		const filteredData: object[] = await this.filterProcessStep(queryWhere, dataObjects, thisSet);
		const sortedData: object[] = await this.selectStep(filteredData, queryOptions);
		const sortedDataFinal: object[] = await this.sortStep(sortedData, queryOptions);

		if (sortedDataFinal.length > 5000) {
			throw new ResultTooLargeError("Result too large");
		}
		return sortedDataFinal as InsightResult[];
	}

	private async filterProcessStep(query: any, listofData: object[], currentSet: string): Promise<object[]> {
		const inProcess: object[] = listofData;

		if (typeof query !== "object") {
			throw new InsightError("Query WHERE is null or empty");
		}
		if (Object.keys(query).length === 0) {
			return listofData;
		}
		if (
			!(
				query.hasOwnProperty("AND") ||
				query.hasOwnProperty("OR") ||
				query.hasOwnProperty("IS") ||
				query.hasOwnProperty("NOT") ||
				query.hasOwnProperty("GT") ||
				query.hasOwnProperty("LT") ||
				query.hasOwnProperty("EQ")
			)
		) {
			throw new InsightError("Query WHERE has invalid filter");
		}
		if (query.hasOwnProperty("AND")) {
			if (Object.keys(query.AND).length !== 2) {
				throw new InsightError("Query has extra properties AND");
			}
			const andArray: object[] = (query as any).AND;
			const waitingArray: object[] = await this.filterProcessStep(andArray[0], inProcess, currentSet);
			const finalArray: object[] = await this.filterProcessStep(andArray[1], waitingArray, currentSet);
			return finalArray;
		}
		if (query.hasOwnProperty("OR")) {
			if (Object.keys(query.OR).length !== 2) {
				throw new InsightError("Query has extra properties OR");
			}
			const orArray: object[] = (query as any).OR;
			const waitingArray1: object[] = await this.filterProcessStep(orArray[0], inProcess, currentSet);
			const waitingArray2: object[] = await this.filterProcessStep(orArray[1], inProcess, currentSet);
			const finalArray: object[] = waitingArray1.concat(waitingArray2);
			return finalArray;
		}
		if (query.hasOwnProperty("IS")) {
			if (Object.keys(query.IS).length !== 1) {
				throw new InsightError("Query has extra properties IS");
			}
			const isObject: string = (query as any).IS.keys[0] as string;
			const id: string = isObject.split("_")[0];
			const sfield: string = isObject.split("_")[1];
			if (id === undefined || sfield === undefined || id !== currentSet) {
				throw new InsightError("Invalid field");
			}
			for (const current of inProcess) {
				if (
					!(current as any).hasOwnProperty(sfield) ||
					typeof (current as any)[sfield] !== "string" ||
					id !== currentSet
				) {
					throw new InsightError("Missing details");
				}
				if (this.checkAndCompare(isObject, (current as any)[sfield])) {
					continue;
				} else {
					inProcess.splice(inProcess.indexOf(current), 1);
				}
			}
			return inProcess;
		}
		if (query.hasOwnProperty("NOT")) {
			if (Object.keys(query.NOT).length !== 1) {
				throw new InsightError("Query has extra properties");
			}
			const intQuery: object = (query as any).NOT;
			const waitingArray: object[] = await this.filterProcessStep(intQuery, inProcess, currentSet);
			for (const current of waitingArray) {
				inProcess.splice(inProcess.indexOf(current), 1);
			}
			return inProcess;
		}
		if (query.hasOwnProperty("GT")) {
			if (Object.keys(query.GT).length !== 1) {
				throw new InsightError("Query has extra properties");
			}

			const gtObject: string = (query as any).GT.keys[0] as string;
			const id: string = gtObject.split("_")[0];
			const nfield: string = gtObject.split("_")[1];
			if (id === undefined || nfield === undefined || id !== currentSet) {
				throw new InsightError("Invalid field");
			}
			for (const current of inProcess) {
				if (!(current as any).hasOwnProperty(nfield) || typeof (current as any)[nfield] !== "number") {
					throw new InsightError("Missing details");
				}
				if ((current as any)[nfield] > (query as any).GT[gtObject]) {
					continue;
				} else {
					inProcess.splice(inProcess.indexOf(current), 1);
				}
			}
			return inProcess;
		}
		if (query.hasOwnProperty("EQ")) {
			if (Object.keys(query.EQ).length !== 1) {
				throw new InsightError("Query has extra properties");
			}
			const eqObject: string = (query as any).EQ.keys[0] as string;
			const id: string = eqObject.split("_")[0];
			const nfield: string = eqObject.split("_")[1];
			if (id === undefined || nfield === undefined || id !== currentSet) {
				throw new InsightError("Invalid field");
			}
			for (const current of inProcess) {
				if (!(current as any).hasOwnProperty(nfield) || typeof (current as any)[nfield] !== "number") {
					throw new InsightError("Missing details");
				}
				if ((current as any)[nfield] === (query as any).EQ[eqObject]) {
					continue;
				} else {
					inProcess.splice(inProcess.indexOf(current), 1);
				}
			}
			return inProcess;
		}
		if (query.hasOwnProperty("LT")) {
			if (Object.keys(query.LT).length !== 1) {
				throw new InsightError("Query has extra properties");
			}
			const eqObject: string = (query as any).EQ.keys[0] as string;
			const id: string = eqObject.split("_")[0];
			const nfield: string = eqObject.split("_")[1];
			if (id === undefined || nfield === undefined || id !== currentSet) {
				throw new InsightError("Invalid field");
			}
			for (const current of inProcess) {
				if (!(current as any).hasOwnProperty(nfield) || typeof (current as any)[nfield] !== "number") {
					throw new InsightError("Missing details");
				}
				if ((current as any)[nfield] < (query as any).EQ[eqObject]) {
					continue;
				} else {
					inProcess.splice(inProcess.indexOf(current), 1);
				}
			}
			return inProcess;
		}

		return inProcess;
	}
	// AI helper functions to validate and parse the query
	private validateAndParseQuery(query: unknown): any {
		if (!query || typeof query !== "object") {
			throw new InsightError("Invalid query format");
		}

		const q = query as any;

		if (!q.WHERE || !q.OPTIONS) {
			throw new InsightError("Query must have WHERE and OPTIONS");
		}

		if (!q.OPTIONS.COLUMNS || !Array.isArray(q.OPTIONS.COLUMNS) || q.OPTIONS.COLUMNS.length === 0) {
			throw new InsightError("COLUMNS must be a non-empty array");
		}

		// Validate column format and dataset consistency
		const datasetIds = new Set<string>();
		for (const column of q.OPTIONS.COLUMNS) {
			if (typeof column !== "string" || !column.includes("_")) {
				throw new InsightError("Invalid column format");
			}
			const datasetId = column.split("_")[0];
			datasetIds.add(datasetId);
		}

		if (datasetIds.size > 1) {
			throw new InsightError("Query cannot reference multiple datasets");
		}

		this.validateFilter(q.WHERE);

		return {
			WHERE: q.WHERE,
			OPTIONS: {
				COLUMNS: q.OPTIONS.COLUMNS,
				ORDER: q.OPTIONS.ORDER,
			},
		};
	}

	private validateFilter(filter: any): void {
		if (!filter || typeof filter !== "object") {
			return; // Empty WHERE is allowed
		}

		const keys = Object.keys(filter);
		if (keys.length === 0) {
			return; // Empty filter is valid
		}

		if (keys.length > 1) {
			throw new InsightError("Filter can only have one key at top level");
		}

		const key = keys[0];
		const validFilters = ["AND", "OR", "NOT", "GT", "LT", "EQ", "IS"];

		if (!validFilters.includes(key)) {
			throw new InsightError(`Invalid filter: ${key}`);
		}
	}

	private getDatasetIdFromQuery(query: any): string {
		const firstColumn = query.OPTIONS.COLUMNS[0];
		return firstColumn.split("_")[0];
	}
	private async selectStep(data: object[], filter: unknown): Promise<object[]> {
		const postProcess: object[] = [];
		if (!filter || filter === null || typeof filter !== "object") {
			throw new InsightError("Query OPTIONS is null or empty");
		}
		if (!filter.hasOwnProperty("ORDER") || !filter.hasOwnProperty("COLUMNS")) {
			throw new InsightError("Query OPTIONS has invalid filter");
		}
		const filterObject: object = (filter as any).COLUMNS;
		if (Object.keys(filterObject).length < 1) {
			throw new InsightError("Query has insufficient properties");
		}

		for (const item of data) {
			const newItem: any = {};
			for (const key in filterObject) {
				newItem[key] = (item as any)[key];
			}
			postProcess.push(newItem);
		}

		return postProcess;
	}

	private async sortStep(data: object[], filter: any): Promise<object[]> {
		if (typeof filter !== "object") {
			throw new InsightError("Query OPTIONS is null or empty");
		}
		if (filter.OPTIONS.ORDER) {
			const orderField = filter.OPTIONS.ORDER;
			data.sort((a, b) => {
				const aVal = (a as any)[orderField];
				const bVal = (b as any)[orderField];

				if (typeof aVal === "number" && typeof bVal === "number") {
					return aVal - bVal;
				} else if (typeof aVal === "string" && typeof bVal === "string") {
					return aVal.localeCompare(bVal);
				}
				return 0;
			});
		}
		return data;
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		try {
			await fs.ensureDir(DATA_DIR);
			const files = await fs.readdir(DATA_DIR);

			// Create array of promises for file reading and parsing
			const datasetPromises = files.map(async (file) => {
				const data = await fs.readFile(`${DATA_DIR}/${file}`, "utf-8");
				const parsed = JSON.parse(data);

				if (!parsed.InsightDataset) {
					return null;
				}

				const info = parsed.InsightDataset;
				return {
					id: info.id,
					kind: InsightDatasetKind.Sections,
					numRows: info.numRow,
				};
			});

			// Wait for all promises to resolve
			const results = await Promise.all(datasetPromises);

			// Filter out null values from invalid datasets
			return results.filter((dataset): dataset is InsightDataset => dataset !== null);
		} catch (err: any) {
			throw new InsightError(`Failed to list datasets: ${err.message || err}`);
		}
	}

	// ---------- Helpers ----------
	// require id to be a non-empty string without underscores
	// return true if id is valid
	// return false if id is invalid
	private isIdValid(id: string): boolean {
		return !!id && !id.includes("_") && id.trim().length > 0;
	}

	//require id to be a string
	//return true if id exists in DATA_DIR
	//return false if id doesn't exist in DATA_DIR
	private async idExists(id: string): Promise<boolean> {
		return fs.pathExists(`${DATA_DIR}/${id}.json`);
	}

	//require content to be a non-empty string
	//return true if content is valid
	//return false if content is invalid
	private isContentValid(content: string): boolean {
		return typeof content === "string" && content.length > 0;
	}

	//add the dataset to memory and write to disk at DATA_DIR
	//require a DataManager that has already processed the dataset
	//return promise object that contains an array of ids of all currently added datasets
	//throw InsightError when cannot write to disk for any reason
	private async addToMemory(manager: DataManager): Promise<string[]> {
		try {
			await fs.ensureDir(DATA_DIR);

			const dataString = await manager.unparsingFromSection();
			await fs.writeFile(`${DATA_DIR}/${manager.insightDataset.id}.json`, dataString);
			return await this.getallIds();
		} catch (err: any) {
			throw new InsightError(`Failed to write dataset: ${err.message || err}`);
		}
	}

	//return an array of ids of all currently added datasets in the disk at DATA_DIR
	private async getallIds(): Promise<string[]> {
		const datasets = await this.listDatasets();
		return datasets.map((d) => d.id);
	}

	private checkAndCompare(wildcardString: string, compareString: string): boolean {
		//chatGPT helper
		const wildcard = "*";
		const wildcardIndex = wildcardString.indexOf(wildcard);

		if (wildcardIndex === -1) {
			return wildcardString === compareString;
		}

		if (wildcardIndex !== 0 && wildcardIndex !== wildcardString.length - 1) {
			return false;
		}

		if (wildcardIndex === 0) {
			const tail = wildcardString.slice(1);
			return compareString.endsWith(tail);
		}

		if (wildcardIndex === wildcardString.length - 1) {
			const head = wildcardString.slice(0, -1);
			return compareString.startsWith(head);
		}

		return false;
	}
}
