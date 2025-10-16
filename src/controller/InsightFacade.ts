import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	ResultTooLargeError,
} from "./IInsightFacade";
import fs from "fs-extra";

/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(
			`InsightFacadeImpl::addDataset() is unimplemented! - id=${id}; content=${content?.length}; kind=${kind}`
		);
	}

	public async removeDataset(id: string): Promise<string> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::removeDataset() is unimplemented! - id=${id};`);
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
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

		const queryWhere: object = (queryObject as any).WHERE; //Copilot suggested casting
		const queryOptions: object = (queryObject as any).OPTIONS; //Copilot suggested casting
		const DATA_DIR = __dirname + "/../../data";
		const dataObjects: object[] = JSON.parse(fs.readFileSync(DATA_DIR, "utf-8"));

		const filteredData: object[] = await this.filterProcessStep(queryWhere, dataObjects, "sections");
		const sortedData: object[] = await this.selectStep(filteredData, queryOptions);
		const sortedDataFinal: object[] = await this.sortStep(sortedData, queryOptions);

		if (sortedDataFinal.length > 5000) {
			throw new ResultTooLargeError("Result too large");
		}
		return sortedDataFinal as InsightResult[];
	}

	private async filterProcessStep(query: object, listofData: object[], currentSet: string): Promise<object[]> {
		const inProcess: object[] = listofData;

		if (typeof query !== "object") {
			throw new InsightError("Query WHERE is null or empty");
		}
		if (Object.keys(query).length === 0) {
			return listofData;
		}
		if (
			!query.hasOwnProperty("AND") ||
			!query.hasOwnProperty("OR") ||
			!query.hasOwnProperty("IS") ||
			!query.hasOwnProperty("NOT") ||
			!query.hasOwnProperty("GT") ||
			!query.hasOwnProperty("LT") ||
			!query.hasOwnProperty("EQ")
		) {
			throw new InsightError("Query WHERE has invalid filter");
		}
		if (query.hasOwnProperty("AND")) {
			if (Object.keys(query).length !== 2) {
				throw new InsightError("Query has extra properties");
			}
			const andArray: object[] = (query as any).AND;
			const waitingArray: object[] = await this.filterProcessStep(andArray[0], inProcess, currentSet);
			const finalArray: object[] = await this.filterProcessStep(andArray[1], waitingArray, currentSet);
			return finalArray;
		}
		if (query.hasOwnProperty("OR")) {
			if (Object.keys(query).length !== 2) {
				throw new InsightError("Query has extra properties");
			}
			const orArray: object[] = (query as any).OR;
			const waitingArray1: object[] = await this.filterProcessStep(orArray[0], inProcess, currentSet);
			const waitingArray2: object[] = await this.filterProcessStep(orArray[1], inProcess, currentSet);
			const finalArray: object[] = waitingArray1.concat(waitingArray2);
			return finalArray;
		}
		if (query.hasOwnProperty("IS")) {
			if (Object.keys(query).length !== 1) {
				throw new InsightError("Query has extra properties");
			}
			const isObject: string = (query as any).IS as string;
			const id: string = isObject.split("_")[0];
			const sfield: string = isObject.split("_")[1];
			if (id === undefined || sfield === undefined) {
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
			if (Object.keys(query).length !== 1) {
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
			if (Object.keys(query).length !== 1) {
				throw new InsightError("Query has extra properties");
			}

			const gtObject: string = (query as any).GT as string;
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
			if (Object.keys(query).length !== 1) {
				throw new InsightError("Query has extra properties");
			}
			const eqObject: string = (query as any).EQ as string;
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
			if (Object.keys(query).length !== 1) {
				throw new InsightError("Query has extra properties");
			}
			const eqObject: string = (query as any).EQ as string;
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

	private async validateQuery(query: unknown): Promise<void> {}
	public async listDatasets(): Promise<InsightDataset[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::listDatasets is unimplemented!`);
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
