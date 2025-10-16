import { DataManager } from "./DataManager";
import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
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
		throw new InsightError(`performQuery() not implemented`);
	}

	// return promise object that contains an array of InsightDataset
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
}
