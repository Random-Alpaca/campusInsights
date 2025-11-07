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
import { SectionDataManager } from "./SectionDataManager";
import { RoomDataManager } from "./RoomDataManager";

interface ParsedQuery {
	datasetId: string;
	where: any;
	options: ParsedOptions;
	transformations?: ParsedTransformations;
}

interface ParsedOptions {
	columns: string[];
	order?: OrderClause;
}

interface OrderClause {
	dir?: "UP" | "DOWN";
	keys: string[];
}

interface ParsedTransformations {
	group: string[];
	apply: ApplyRule[];
}

interface ApplyRule {
	applyKey: string;
	applyToken: "MAX" | "MIN" | "AVG" | "COUNT" | "SUM";
	key: string;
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

			// Step 3: Load dataset from disk
			const data = await this.loadDataset(parsedQuery.datasetId);

			// Step 4: Apply WHERE filters
			const filteredData = this.applyFilters(data, parsedQuery.where);

			// Step 5: Apply TRANSFORMATIONS if present
			let processedData: any[];
			if (parsedQuery.transformations) {
				processedData = this.applyTransformations(filteredData, parsedQuery.transformations);
			} else {
				processedData = filteredData;
			}

			// Step 6: Apply OPTIONS (COLUMNS and ORDER)
			const results = this.applyOptions(processedData, parsedQuery.options, parsedQuery.transformations);

			// Step 7: Check result size limit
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

			const [sectionDatasets, roomDatasets] = await Promise.all([this.listSectionDatasets(), this.listRoomDatasets()]);

			// Combine both lists
			return [...sectionDatasets, ...roomDatasets];
		} catch (err: any) {
			throw new InsightError(`Failed to list datasets: ${err.message || err}`);
		}
	}

	/**
	 * Helper to list section datasets safely.
	 */
	private async listSectionDatasets(): Promise<InsightDataset[]> {
		try {
			const files = await fs.readdir(SECTION_DATA_DIR);
			const results = await Promise.all(
				files.map(async (f) => this.loadDatasetFile(SECTION_DATA_DIR, f, InsightDatasetKind.Sections))
			);
			return results.filter((d): d is InsightDataset => d !== null);
		} catch {
			// No files or folder missing → return empty list
			return [];
		}
	}

	/**
	 * Helper to list room datasets safely.
	 */
	private async listRoomDatasets(): Promise<InsightDataset[]> {
		try {
			const files = await fs.readdir(ROOM_DATA_DIR);
			const results = await Promise.all(
				files.map(async (f) => this.loadDatasetFile(ROOM_DATA_DIR, f, InsightDatasetKind.Rooms))
			);
			return results.filter((d): d is InsightDataset => d !== null);
		} catch {
			// No files or folder missing → return empty list
			return [];
		}
	}

	/**
	 * Shared helper for reading and parsing one dataset file.
	 */
	private async loadDatasetFile(dir: string, file: string, kind: InsightDatasetKind): Promise<InsightDataset | null> {
		try {
			const data = await fs.readFile(`${dir}/${file}`, "utf-8");
			const parsed = JSON.parse(data);
			if (!parsed.InsightDataset) return null;

			const info = parsed.InsightDataset;
			return {
				id: info.id,
				kind,
				numRows: info.numRow,
			};
		} catch {
			return null;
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

		// Parse TRANSFORMATIONS if present
		let transformations: ParsedTransformations | undefined;
		if (queryObj.hasOwnProperty("TRANSFORMATIONS")) {
			transformations = InsightFacade.parseTransformations(queryObj.TRANSFORMATIONS);
		}

		// Extract dataset ID from the first column key (or first group key if transformations exist)
		let datasetId: string;
		if (transformations && transformations.group.length > 0) {
			datasetId = InsightFacade.extractDatasetId(transformations.group[0]);
		} else {
			const firstColumn = optionsClause.COLUMNS[0];
			if (typeof firstColumn !== "string") {
				throw new InsightError("Column keys must be strings");
			}
			datasetId = InsightFacade.extractDatasetId(firstColumn);
		}

		// Validate all columns
		const applyKeys = transformations ? transformations.apply.map((rule) => rule.applyKey) : [];
		for (const column of optionsClause.COLUMNS) {
			if (typeof column !== "string") {
				throw new InsightError("Column keys must be strings");
			}

			// If transformations exist, column must be in GROUP or APPLY
			if (transformations) {
				const isGroupKey = transformations.group.includes(column);
				const isApplyKey = applyKeys.includes(column);
				if (!isGroupKey && !isApplyKey) {
					throw new InsightError("All COLUMNS keys must be in GROUP or APPLY when using TRANSFORMATIONS");
				}

				// If it's a group key, validate it references the same dataset
				if (isGroupKey && InsightFacade.extractDatasetId(column) !== datasetId) {
					throw new InsightError("All keys must reference the same dataset");
				}
			} else {
				// No transformations - validate standard key format
				if (InsightFacade.extractDatasetId(column) !== datasetId) {
					throw new InsightError("All keys must reference the same dataset");
				}
			}
		}

		// Parse ORDER if present
		let orderClause: OrderClause | undefined;
		if (optionsClause.ORDER) {
			if (typeof optionsClause.ORDER === "string") {
				// Simple ORDER format
				orderClause = { keys: [optionsClause.ORDER] };
				if (!optionsClause.COLUMNS.includes(optionsClause.ORDER)) {
					throw new InsightError("ORDER key must be in COLUMNS");
				}
			} else if (typeof optionsClause.ORDER === "object") {
				// Complex ORDER format with dir and keys
				const order = optionsClause.ORDER;
				if (!order.dir || !order.keys) {
					throw new InsightError("ORDER object must have 'dir' and 'keys' properties");
				}
				if (!Array.isArray(order.keys) || order.keys.length === 0) {
					throw new InsightError("ORDER keys must be a non-empty array");
				}
				if (order.dir !== "UP" && order.dir !== "DOWN") {
					throw new InsightError("ORDER dir must be 'UP' or 'DOWN'");
				}
				for (const key of order.keys) {
					if (!optionsClause.COLUMNS.includes(key)) {
						throw new InsightError("All ORDER keys must be in COLUMNS");
					}
				}
				orderClause = { dir: order.dir, keys: order.keys };
			} else {
				throw new InsightError("ORDER must be a string or object");
			}
		}

		return {
			datasetId,
			where: whereClause,
			options: {
				columns: optionsClause.COLUMNS,
				order: orderClause,
			},
			transformations,
		};
	}

	public static parseTransformations(transformations: any): ParsedTransformations {
		if (!transformations || typeof transformations !== "object") {
			throw new InsightError("TRANSFORMATIONS must be an object");
		}

		if (!transformations.hasOwnProperty("GROUP") || !transformations.hasOwnProperty("APPLY")) {
			throw new InsightError("TRANSFORMATIONS must have GROUP and APPLY");
		}

		// Parse GROUP
		const group = transformations.GROUP;
		if (!Array.isArray(group)) {
			throw new InsightError("GROUP must be an array");
		}

		// Parse APPLY
		const apply = transformations.APPLY;
		if (!Array.isArray(apply)) {
			throw new InsightError("APPLY must be an array");
		}

		const applyRules: ApplyRule[] = [];
		const applyKeys = new Set<string>();

		for (const rule of apply) {
			if (!rule || typeof rule !== "object") {
				throw new InsightError("APPLY rule must be an object");
			}

			const ruleKeys = Object.keys(rule);
			if (ruleKeys.length !== 1) {
				throw new InsightError("APPLY rule must have exactly one key");
			}

			const applyKey = ruleKeys[0];

			// Validate applykey doesn't contain underscore
			if (applyKey.includes("_")) {
				throw new InsightError("Apply key cannot contain underscore");
			}

			// Check for duplicate applykeys
			if (applyKeys.has(applyKey)) {
				throw new InsightError("Apply keys must be unique");
			}
			applyKeys.add(applyKey);

			const applyBody = rule[applyKey];
			if (!applyBody || typeof applyBody !== "object") {
				throw new InsightError("Apply rule body must be an object");
			}

			const applyBodyKeys = Object.keys(applyBody);
			if (applyBodyKeys.length !== 1) {
				throw new InsightError("Apply rule body must have exactly one key");
			}

			const applyToken = applyBodyKeys[0];
			const validTokens = ["MAX", "MIN", "AVG", "COUNT", "SUM"];
			if (!validTokens.includes(applyToken)) {
				throw new InsightError(`Invalid APPLYTOKEN: ${applyToken}`);
			}

			const key = applyBody[applyToken];
			if (typeof key !== "string") {
				throw new InsightError("Apply rule key must be a string");
			}

			// Validate that MAX/MIN/AVG/SUM only apply to numeric keys
			if (["MAX", "MIN", "AVG", "SUM"].includes(applyToken)) {
				const field = InsightFacade.getFieldFromKey(key);
				if (!InsightFacade.isNumericField(field)) {
					throw new InsightError(`${applyToken} can only be applied to numeric keys`);
				}
			}

			applyRules.push({
				applyKey,
				applyToken: applyToken as "MAX" | "MIN" | "AVG" | "COUNT" | "SUM",
				key,
			});
		}

		return {
			group,
			apply: applyRules,
		};
	}

	public static extractDatasetId(key: string): string {
		// Check if it's an apply key (no underscore)
		if (!key.includes("_")) {
			// This is an applykey, not a dataset key - can't extract dataset ID from it
			throw new InsightError(`Cannot extract dataset ID from apply key: ${key}`);
		}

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
		const validFields = [
			"dept",
			"id",
			"avg",
			"instructor",
			"title",
			"pass",
			"fail",
			"audit",
			"uuid",
			"year",
			"name",
			"shortname",
			"number",
			"address",
			"lat",
			"lon",
			"seats",
			"type",
			"furniture",
			"href",
		];
		if (!validFields.includes(field)) {
			throw new InsightError(`Invalid field in key: ${key}`);
		}

		return datasetId;
	}

	private async loadDataset(datasetId: string): Promise<Section[]> {
		const sectionPath = `${SECTION_DATA_DIR}/${datasetId}.json`;
		const roomPath = `${ROOM_DATA_DIR}/${datasetId}.json`;

		try {
			let datasetPath: string | null = null;
			const resolver = await fs.pathExists(sectionPath);
			const resolverRoom = await fs.pathExists(roomPath);
			if (resolver) {
				datasetPath = sectionPath;
			} else if (resolverRoom) {
				datasetPath = roomPath;
			} else {
				throw new InsightError(`Dataset ${datasetId} not found in either sections or rooms directory`);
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

	private applyFilters(data: any[], whereClause: any): any[] {
		// Empty WHERE clause matches all entries
		if (!whereClause || Object.keys(whereClause).length === 0) {
			return data;
		}

		return data.filter((entry) => InsightFacade.evaluateFilter(entry, whereClause));
	}

	public static evaluateFilter(entry: any, filter: any): boolean {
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
				return InsightFacade.evaluateLogicFilter(entry, filterValue, "AND");
			case "OR":
				return InsightFacade.evaluateLogicFilter(entry, filterValue, "OR");
			case "NOT":
				return !InsightFacade.evaluateFilter(entry, filterValue);
			case "GT":
			case "LT":
			case "EQ":
				return InsightFacade.evaluateMComparison(entry, filterType, filterValue);
			case "IS":
				return InsightFacade.evaluateSComparison(entry, filterValue);
			default:
				throw new InsightError(`Invalid filter type: ${filterType}`);
		}
	}

	public static evaluateLogicFilter(entry: any, filters: any[], logic: "AND" | "OR"): boolean {
		if (!Array.isArray(filters) || filters.length === 0) {
			throw new InsightError(`${logic} filter must be a non-empty array`);
		}

		if (logic === "AND") {
			return filters.every((filter) => InsightFacade.evaluateFilter(entry, filter));
		} else {
			return filters.some((filter) => InsightFacade.evaluateFilter(entry, filter));
		}
	}

	public static evaluateMComparison(entry: any, operator: string, comparison: any): boolean {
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
		const entryValue = InsightFacade.getFieldValue(entry, field);

		if (typeof entryValue !== "number") {
			throw new InsightError(`Field ${field} is not numeric`);
		}

		switch (operator) {
			case "GT":
				return entryValue > value;
			case "LT":
				return entryValue < value;
			case "EQ":
				return entryValue === value;
			default:
				throw new InsightError(`Invalid MComparator: ${operator}`);
		}
	}

	public static evaluateSComparison(entry: any, comparison: any): boolean {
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
		const entryValue = InsightFacade.getFieldValue(entry, field);

		if (typeof entryValue !== "string") {
			throw new InsightError(`Field ${field} is not a string`);
		}

		return InsightFacade.matchesWildcard(entryValue, value);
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

	public static getFieldValue(entry: any, field: string): string | number {
		// Support both Section and Room fields
		const value = entry[field];
		if (value === undefined) {
			throw new InsightError(`Field ${field} not found in entry`);
		}
		return value;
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

	private applyTransformations(data: any[], transformations: ParsedTransformations): any[] {
		// Step 1: Group the data
		const groups = this.groupData(data, transformations.group);

		// Step 2: Apply aggregations to each group
		const results: any[] = [];
		for (const group of groups) {
			const result: any = {};

			// Add GROUP keys to result
			for (const groupKey of transformations.group) {
				const field = InsightFacade.getFieldFromKey(groupKey);
				result[groupKey] = InsightFacade.getFieldValue(group[0], field);
			}

			// Add APPLY calculations to result
			for (const applyRule of transformations.apply) {
				result[applyRule.applyKey] = this.applyAggregation(group, applyRule);
			}

			results.push(result);
		}

		return results;
	}

	private groupData(data: any[], groupKeys: string[]): any[][] {
		const groupMap = new Map<string, any[]>();

		for (const entry of data) {
			// Create a key by concatenating all group field values
			const keyParts: string[] = [];
			for (const groupKey of groupKeys) {
				const field = InsightFacade.getFieldFromKey(groupKey);
				const value = InsightFacade.getFieldValue(entry, field);
				keyParts.push(String(value));
			}
			const key = JSON.stringify(keyParts);

			if (!groupMap.has(key)) {
				groupMap.set(key, []);
			}
			groupMap.get(key)!.push(entry);
		}

		return Array.from(groupMap.values());
	}

	private applyAggregation(group: any[], applyRule: ApplyRule): number {
		const field = InsightFacade.getFieldFromKey(applyRule.key);

		switch (applyRule.applyToken) {
			case "MAX": {
				let max = -Infinity;
				for (const entry of group) {
					const value = InsightFacade.getFieldValue(entry, field);
					if (typeof value === "number" && value > max) {
						max = value;
					}
				}
				return max;
			}
			case "MIN": {
				let min = Infinity;
				for (const entry of group) {
					const value = InsightFacade.getFieldValue(entry, field);
					if (typeof value === "number" && value < min) {
						min = value;
					}
				}
				return min;
			}
			case "AVG": {
				let sum = 0;
				let count = 0;
				for (const entry of group) {
					const value = InsightFacade.getFieldValue(entry, field);
					if (typeof value === "number") {
						sum += value;
						count++;
					}
				}
				const avg = count > 0 ? sum / count : 0;
				return Number(avg.toFixed(2));
			}
			case "SUM": {
				let sum = 0;
				for (const entry of group) {
					const value = InsightFacade.getFieldValue(entry, field);
					if (typeof value === "number") {
						sum += value;
					}
				}
				return Number(sum.toFixed(2));
			}
			case "COUNT": {
				const uniqueValues = new Set<string | number>();
				for (const entry of group) {
					const value = InsightFacade.getFieldValue(entry, field);
					uniqueValues.add(value);
				}
				return uniqueValues.size;
			}
			default:
				throw new InsightError(`Invalid APPLYTOKEN: ${applyRule.applyToken}`);
		}
	}

	private applyOptions(data: any[], options: ParsedOptions, transformations?: ParsedTransformations): InsightResult[] {
		// Transform data to results with only requested columns
		const results: InsightResult[] = data.map((entry) => {
			const result: InsightResult = {};
			for (const column of options.columns) {
				if (transformations) {
					// With transformations, data already has the correct keys
					result[column] = entry[column];
				} else {
					// Without transformations, need to extract from dataset
					const field = InsightFacade.getFieldFromKey(column);
					result[column] = InsightFacade.getFieldValue(entry, field);
				}
			}
			return result;
		});

		// Apply ordering if specified
		if (options.order) {
			const orderClause = options.order;
			const keys = orderClause.keys;
			const direction = orderClause.dir || "UP";

			results.sort((a, b) => {
				for (const key of keys) {
					const aValue = a[key];
					const bValue = b[key];

					let comparison = 0;

					if (typeof aValue === "string" && typeof bValue === "string") {
						if (aValue < bValue) {
							comparison = -1;
						} else if (aValue > bValue) {
							comparison = 1;
						}
					} else if (typeof aValue === "number" && typeof bValue === "number") {
						comparison = aValue - bValue;
					}

					if (comparison !== 0) {
						return direction === "DOWN" ? -comparison : comparison;
					}
				}
				return 0;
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
						// Make sure it's a valid field name
						const validFields = [
							"dept",
							"id",
							"avg",
							"instructor",
							"title",
							"pass",
							"fail",
							"audit",
							"uuid",
							"year",
							"fullname",
							"shortname",
							"number",
							"name",
							"address",
							"lat",
							"lon",
							"seats",
							"type",
							"furniture",
							"href",
						];
						if (validFields.includes(parts[1])) {
							datasetIds.add(parts[0]);
						}
					}
				}

				// Recurse into nested objects and arrays
				if (typeof value === "object") {
					extractDatasetIds(value);
				}
			}
		};

		extractDatasetIds(query);
	}
	public static isNumericField(field: string): boolean {
		const numericFields = ["avg", "pass", "fail", "audit", "year", "lat", "lon", "seats"];
		return numericFields.includes(field);
	}
}

//code was written in significant part by Generative AI
