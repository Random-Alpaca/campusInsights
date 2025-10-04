import { IInsightFacade, InsightDataset, InsightDatasetKind, InsightError, InsightResult } from "./IInsightFacade";
import { DataManager } from "./DataManager";
/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	public persistentData: string = "./data";
	public dataManager: DataManager[] = [];
	public datasetNames: string[] = []; // store dataset IDs
	
	//read from data the json files from memory
	private persisitent() {
		return;
	}

	// requires id as string, content as base64 string, kind as InsightDatasetKind
	// returns a promise that resolves to an array of all dataset IDs added so far
	// or rejects with an InsightError if the dataset is invalid
	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		const manager = new DataManager(id);
		const courses = await manager.addData(content); // returns course[]

		if (courses.length === 0) {
			throw new InsightError("No valid courses found in dataset");
		}

		this.dataManager.push(manager);
		this.datasetNames.push(id); // store dataset ID

		// return the list of all dataset names added so far
		return [...this.datasetNames]; // Promise resolves automatically because method is async
	}

	public async removeDataset(id: string): Promise<string> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::removeDataset() is unimplemented! - id=${id};`);
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::performQuery() is unimplemented! - query=${query};`);
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::listDatasets is unimplemented!`);
	}
}
