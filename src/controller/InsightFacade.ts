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
import { Section } from "./section";
import JSZip from "jszip";
import { SectionDataManager } from "./SectionDataManager";
import { RoomDataManager } from "./RoomDataManager";
interface ParsedQuery {
	datasetId: string;
	where: any;
	options: ParsedOptions;
}

interface ParsedOptions {
	columns: string[];
	order?: string;
}

const SECTION_DATA_DIR = __dirname + "/../../data/sections";
const ROOM_DATA_DIR = __dirname + "/../../data/rooms";

export default class InsightFacade implements IInsightFacade {
	// require id to be a non-empty string without underscores
	//         content to be a non-empty string of base64 zip file
	//         kind to be either InsightDatasetKind.Sections or InsightDatasetKind.Rooms
	// return promise object that contains an array of ids of all currently added datasets
	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		await Promise.all([fs.ensureDir(SECTION_DATA_DIR), fs.ensureDir(ROOM_DATA_DIR)]);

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
			let manager: DataManager;

			if (kind === InsightDatasetKind.Sections) {
				manager = new SectionDataManager(id, kind, 0);
			} else if (kind === InsightDatasetKind.Rooms) {
				manager = new RoomDataManager(id, kind, 0);
			} else {
				throw new InsightError(`Invalid dataset kind: ${kind}`);
			}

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

		await Promise.all([fs.ensureDir(SECTION_DATA_DIR), fs.ensureDir(ROOM_DATA_DIR)]);
		const sectionPath = `${SECTION_DATA_DIR}/${id}.json`;
		const roomPath = `${ROOM_DATA_DIR}/${id}.json`;

		if (!(await this.idExists(id))) {
			throw new NotFoundError(`Dataset with id '${id}' not found`);
		}

		try {
			if (await fs.pathExists(sectionPath)) {
				await fs.remove(sectionPath);
			} else if (await fs.pathExists(roomPath)) {
				await fs.remove(roomPath);
			}
			return id;
		} catch (err: any) {
			throw new InsightError(`Failed to remove dataset: ${err.message || err}`);
		}
	}

	// require query
	// return promise object that contains an array of query results
	// throw InsightError when query is invalid or when the result too large
	public async performQuery(query: unknown): Promise<InsightResult[]> {
		try {
			// Step 1: Basic validation - check if query is an object
			if (!query || typeof query !== "object" || Array.isArray(query)) {
				throw new InsightError("Query must be a valid object");
			}

			const queryObj = query as any;

			// Step 2: Parse and validate query structure
			this.ensureSingleDataset(queryObj);
			const parsedQuery = InsightFacade.parseQuery(queryObj);

			// Step 3: Load dataset from disk if needed
			const sections = await this.loadDataset(parsedQuery.datasetId);

			// Step 4: Apply WHERE filters
			const filteredSections = this.applyFilters(sections, parsedQuery.where);

			// Step 5: Apply COLUMNS selection and ORDER sorting
			const results = this.applyOptions(filteredSections, parsedQuery.options);

			// Step 6: Check result size limit
			const maxLength = 5000;
			if (results.length > maxLength) {
				throw new ResultTooLargeError("Query result exceeds maximum size of 5000");
			}

			return results;
		} catch (error: any) {
			if (error instanceof ResultTooLargeError || error instanceof InsightError) {
				throw error;
			}
			throw new InsightError(`Failed to perform query: ${error.message || error}`);
		}
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		try {
			await Promise.all([fs.ensureDir(SECTION_DATA_DIR), fs.ensureDir(ROOM_DATA_DIR)]);
			const [sectionFiles, roomFiles] = await Promise.all([fs.readdir(SECTION_DATA_DIR), fs.readdir(ROOM_DATA_DIR)]);

			const loadDatasetFile = async (dir: string, file: string, kind: InsightDatasetKind) => {
				const data = await fs.readFile(`${dir}/${file}`, "utf-8");
				const parsed = JSON.parse(data);
				if (!parsed.InsightDataset) return null;
				const info = parsed.InsightDataset;
				return {
					id: info.id,
					kind,
					numRows: info.numRow,
				};
			};

			const sectionPromises = sectionFiles.map((f) =>
				loadDatasetFile(SECTION_DATA_DIR, f, InsightDatasetKind.Sections)
			);
			const roomPromises = roomFiles.map((f) => loadDatasetFile(ROOM_DATA_DIR, f, InsightDatasetKind.Rooms));

			const all = await Promise.all([...sectionPromises, ...roomPromises]);
			return all.filter((d): d is InsightDataset => d !== null);
		} catch (err: any) {
			throw new InsightError(`Failed to list datasets: ${err.message || err}`);
		}
	}

	// ---------- Helpers ----------

	// require content as a base64 string of the zip file
	// return promise object that contains the folder named courses
	// throw InsightError when no courses folder found
	// public async loadSectionFolder(data: string): Promise<JSZip> {
	// 	const zip = new JSZip();
	// 	const loadedZip = await zip.loadAsync(data, { base64: true });

	// 	const coursesFolder = loadedZip.folder("courses");
	// 	if (!coursesFolder) {
	// 		throw new InsightError("No courses folder found in zip");
	// 	}
	// 	return coursesFolder;
	// }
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
		const [inSections, inRooms] = await Promise.all([
			fs.pathExists(`${SECTION_DATA_DIR}/${id}.json`),
			fs.pathExists(`${ROOM_DATA_DIR}/${id}.json`),
		]);
		return inSections || inRooms;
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
			const targetDir =
				manager.getInsightDataset().kind === InsightDatasetKind.Rooms ? ROOM_DATA_DIR : SECTION_DATA_DIR;

			await fs.ensureDir(targetDir);

			const dataString = await manager.unparsing();
			await fs.writeFile(`${targetDir}/${manager.getInsightDataset().id}.json`, dataString);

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

	public static parseQuery(queryObj: any): ParsedQuery {
		// Validate required top-level structure
		if (!queryObj.hasOwnProperty("WHERE") || !queryObj.hasOwnProperty("OPTIONS")) {
			throw new InsightError("Query must have WHERE and OPTIONS");
		}

		// Parse WHERE clause
		const whereClause = queryObj.WHERE;
		if (typeof whereClause !== "object") {
			throw new InsightError("WHERE must be an object");
		}

		// Parse OPTIONS clause
		const optionsClause = queryObj.OPTIONS;
		if (typeof optionsClause !== "object") {
			throw new InsightError("OPTIONS must be an object");
		}

		if (!optionsClause.COLUMNS || !Array.isArray(optionsClause.COLUMNS)) {
			throw new InsightError("OPTIONS must have COLUMNS array");
		}

		if (optionsClause.COLUMNS.length === 0) {
			throw new InsightError("COLUMNS cannot be empty");
		}

		// Extract dataset ID from the first column key
		const firstColumn = optionsClause.COLUMNS[0];
		if (typeof firstColumn !== "string") {
			throw new InsightError("Column keys must be strings");
		}

		const datasetId = InsightFacade.extractDatasetId(firstColumn);

		// Validate all columns use the same dataset ID
		for (const column of optionsClause.COLUMNS) {
			if (typeof column !== "string") {
				throw new InsightError("Column keys must be strings");
			}
			if (InsightFacade.extractDatasetId(column) !== datasetId) {
				throw new InsightError("All keys must reference the same dataset");
			}
		}

		// Validate ORDER if present
		let orderKey: string = "";
		if (optionsClause.ORDER) {
			if (typeof optionsClause.ORDER !== "string") {
				throw new InsightError("ORDER must be a string");
			}
			orderKey = optionsClause.ORDER;
			if (!optionsClause.COLUMNS.includes(orderKey)) {
				throw new InsightError("ORDER key must be in COLUMNS");
			}
			if (InsightFacade.extractDatasetId(orderKey) !== datasetId) {
				throw new InsightError("ORDER key must reference the same dataset");
			}
		}

		return {
			datasetId,
			where: whereClause,
			options: {
				columns: optionsClause.COLUMNS,
				order: orderKey,
			},
		};
	}

	public static extractDatasetId(key: string): string {
		const parts = key.split("_");
		if (parts.length !== 2) {
			throw new InsightError(`Invalid key format: ${key}`);
		}

		const [datasetId, field] = parts;

		// Validate dataset ID format (no underscores, not only whitespace)
		if (!datasetId || datasetId.trim().length === 0) {
			throw new InsightError(`Invalid dataset ID in key: ${key}`);
		}

		// Validate field name
		// shouldn't be here should in some other function made it really hard to understand what this code is ultimately doing
		// the error message doesn't have to come from this function
		const validFields = ["dept", "id", "avg", "instructor", "title", "pass", "fail", "audit", "uuid", "year"];
		if (!validFields.includes(field)) {
			throw new InsightError(`Invalid field in key: ${key}`);
		}

		return datasetId;
	}

	private async loadDataset(datasetId: string): Promise<Section[]> {
		const datasetPath = `${SECTION_DATA_DIR}/${datasetId}.json`;

		try {
			if (!(await fs.pathExists(datasetPath))) {
				throw new InsightError(`Dataset ${datasetId} not found`);
			}

			const dataString = await fs.readFile(datasetPath, "utf-8");
			const parsed = JSON.parse(dataString);

			if (!parsed.result || !Array.isArray(parsed.result)) {
				throw new InsightError(`Invalid dataset format for ${datasetId}`);
			}

			return parsed.result;
		} catch (error: any) {
			if (error instanceof InsightError) {
				throw error;
			}
			throw new InsightError(`Failed to load dataset ${datasetId}: ${error.message}`);
		}
	}

	private applyFilters(sections: Section[], whereClause: any): Section[] {
		// Empty WHERE clause matches all sections
		if (!whereClause || Object.keys(whereClause).length === 0) {
			return sections;
		}

		return sections.filter((section) => InsightFacade.evaluateFilter(section, whereClause));
	}

	public static evaluateFilter(section: Section, filter: any): boolean {
		if (!filter || typeof filter !== "object") {
			return true;
		}

		const keys = Object.keys(filter);
		if (keys.length !== 1) {
			throw new InsightError("Filter must have exactly one key");
		}

		const filterType = keys[0];
		const filterValue = filter[filterType];

		switch (filterType) {
			case "AND":
				return InsightFacade.evaluateLogicFilter(section, filterValue, "AND");
			case "OR":
				return InsightFacade.evaluateLogicFilter(section, filterValue, "OR");
			case "NOT":
				return !InsightFacade.evaluateFilter(section, filterValue);
			case "GT":
			case "LT":
			case "EQ":
				return InsightFacade.evaluateMComparison(section, filterType, filterValue);
			case "IS":
				return InsightFacade.evaluateSComparison(section, filterValue);
			default:
				throw new InsightError(`Invalid filter type: ${filterType}`);
		}
	}

	public static evaluateLogicFilter(section: Section, filters: any[], logic: "AND" | "OR"): boolean {
		if (!Array.isArray(filters) || filters.length === 0) {
			throw new InsightError(`${logic} filter must be a non-empty array`);
		}

		if (logic === "AND") {
			return filters.every((filter) => InsightFacade.evaluateFilter(section, filter));
		} else {
			return filters.some((filter) => InsightFacade.evaluateFilter(section, filter));
		}
	}

	public static evaluateMComparison(section: Section, operator: string, comparison: any): boolean {
		if (!comparison || typeof comparison !== "object") {
			throw new InsightError("MComparison must be an object");
		}

		const keys = Object.keys(comparison);
		if (keys.length !== 1) {
			throw new InsightError("MComparison must have exactly one key");
		}

		const key = keys[0];
		const value = comparison[key];

		if (typeof value !== "number") {
			throw new InsightError("MComparison value must be a number");
		}

		const field = InsightFacade.getFieldFromKey(key);
		const sectionValue = InsightFacade.getSectionFieldValue(section, field);

		if (typeof sectionValue !== "number") {
			throw new InsightError(`Field ${field} is not numeric`);
		}

		switch (operator) {
			case "GT":
				return sectionValue > value;
			case "LT":
				return sectionValue < value;
			case "EQ":
				return sectionValue === value;
			default:
				throw new InsightError(`Invalid MComparator: ${operator}`);
		}
	}

	public static evaluateSComparison(section: Section, comparison: any): boolean {
		if (!comparison || typeof comparison !== "object") {
			throw new InsightError("SComparison must be an object");
		}

		const keys = Object.keys(comparison);
		if (keys.length !== 1) {
			throw new InsightError("SComparison must have exactly one key");
		}

		const key = keys[0];
		const value = comparison[key];

		if (typeof value !== "string") {
			throw new InsightError("SComparison value must be a string");
		}

		//get the field name using for comparison
		const field = InsightFacade.getFieldFromKey(key);
		const sectionValue = InsightFacade.getSectionFieldValue(section, field);

		if (typeof sectionValue !== "string") {
			throw new InsightError(`Field ${field} is not a string`);
		}

		return InsightFacade.matchesWildcard(sectionValue, value);
	}

	// require text as the field's value and pattern as the input in where
	// output true if the string match the pattern including wildcard cases
	public static matchesWildcard(text: string, pattern: string): boolean {
		const startsWithWildcard = pattern.startsWith("*");
		const endsWithWildcard = pattern.endsWith("*");

		// Ensure no internal '*'s except possibly first and last
		const inner = pattern.slice(startsWithWildcard ? 1 : 0, endsWithWildcard ? -1 : pattern.length);
		if (inner.includes("*")) {
			throw new InsightError("Wildcards can only be at start/end of string");
		}

		if (startsWithWildcard && endsWithWildcard) {
			// *pattern* → contains
			return text.includes(inner);
		} else if (startsWithWildcard) {
			// *pattern → ends with
			return text.endsWith(inner);
		} else if (endsWithWildcard) {
			// pattern* → starts with
			return text.startsWith(inner);
		} else {
			// exact match
			return text === pattern;
		}
	}

	// extract dataset Name from the key string
	public static getFieldFromKey(key: string): string {
		const parts = key.split("_");
		if (parts.length !== 2) {
			throw new InsightError(`Invalid key format: ${key}`);
		}
		return parts[1];
	}

	public static getSectionFieldValue(section: Section, field: string): string | number {
		switch (field) {
			case "dept":
				return section.dept;
			case "id":
				return section.id;
			case "avg":
				return section.avg;
			case "instructor":
				return section.instructor;
			case "title":
				return section.title;
			case "pass":
				return section.pass;
			case "fail":
				return section.fail;
			case "audit":
				return section.audit;
			case "uuid":
				return section.uuid;
			case "year":
				return section.year;
			default:
				throw new InsightError(`Invalid field: ${field}`);
		}
	}

	private applyOptions(sections: Section[], options: ParsedOptions): InsightResult[] {
		// Transform sections to results with only requested columns
		const results: InsightResult[] = sections.map((section) => {
			const result: InsightResult = {};
			for (const column of options.columns) {
				const field = InsightFacade.getFieldFromKey(column);
				result[column] = InsightFacade.getSectionFieldValue(section, field);
			}
			return result;
		});

		// Apply ordering if specified
		if (options.order) {
			const orderKey = options.order;
			results.sort((a, b) => {
				const aValue = a[orderKey];
				const bValue = b[orderKey];

				if (typeof aValue === "string" && typeof bValue === "string") {
					return aValue.localeCompare(bValue);
				} else if (typeof aValue === "number" && typeof bValue === "number") {
					return aValue - bValue;
				} else {
					throw new InsightError("Inconsistent types for ORDER key");
				}
			});
		}

		return results;
	}

	/**
	 * Validates that only one dataset ID is used throughout the query.
	 *
	 * @param query - The query object to inspect.
	 * @returns The dataset ID used across the query.
	 * @throws InsightError if multiple or missing dataset IDs are found.
	 */
	private ensureSingleDataset(query: any): void {
		const datasetIds = new Set<string>();

		const extractDatasetIds = (node: any): void => {
			if (typeof node !== "object" || node === null) return;

			for (const key of Object.keys(node)) {
				const value = node[key];

				if (typeof key === "string" && key.includes("_")) {
					// Potential field key (e.g., "sections_avg")
					const parts = key.split("_");
					if (parts.length === 2 && parts[0].trim().length > 0) {
						datasetIds.add(parts[0]);
					}
				}

				// Recurse into nested objects and arrays
				if (typeof value === "object") {
					extractDatasetIds(value);
				}
			}
		};

		extractDatasetIds(query);

		if (datasetIds.size > 1) {
			throw new InsightError("Query can only reference a single dataset.");
		}
	}
}
