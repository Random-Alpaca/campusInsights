import { DataManager } from "./DataManager";
import { IInsightFacade, InsightDataset, InsightDatasetKind, InsightError, InsightResult } from "./IInsightFacade";

/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	//add the new dataset in the zip file in content to the memory then
	//return a list of dataset name, call list data set and only get the id
	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		if (!this.IsIdValid(id)) {
			throw new Error(`InsightFacadeImpl::addDataSet() is unimplemented! - id=${id};`);
		}
		if (this.IsContentValid(content) !== false) {
			throw new Error(`InsightFacadeImpl::addDataset() is unimplemented! - id=${id};`);
		}

		try {
			let Manager = new DataManager(id, kind, 0);
			await Manager.readZip(content);
			try {
			return this.addingToMemory(Manager).then((value: string[]) => {
				return value;
			});
		}
		catch (err) {
			throw new Error("failed to add dataset to memory");
		}
		} catch (err) {
			throw new Error("failed to add dataset");
		}
	}

	public async removeDataset(id: string): Promise<string> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::removeDataset() is unimplemented! - id=${id};`);
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::performQuery() is unimplemented! - query=${query};`);
	}

	// access the persisitent address to go through all the files, get their data to constructs InsightDataSet
	public async listDatasets(): Promise<InsightDataset[]> {
		// TODO: Remove this once you implement the methods!
		return new Promise<InsightDataset[]>((resolve, reject) => {
			resolve([]);
			if (false) {
				reject(new Error("no dataset found"));
			}
		});
		//throw new Error("InsightFacadeImpl::listDatasets() is unimplemented!");
	}

	private IsIdValid(id: string): boolean {
		// if ((this.IdExisted(id) === true, id.includes("_") && id.includes(" "))) {
		// 	return false;
		// }
		return false;
	}
	private IsContentValid(content: string): boolean {
		// if (content.trim().length === 0) {
		// 	return false;
		// }
		// if (content === null || content === undefined) {
		// 	return false;
		// }
		// if (typeof content !== "string") {
		// 	return false;
		// }
		return false;
	}
	private IdExisted(id: string): boolean {
		//check the persistent address to see if there is a file with the same id
		try {
			this.listDatasets().then((value: InsightDataset[]) => {
				for (let i = 0; i < value.length; i++) {
					if (value[i].id === id) {
						return true;
					}
				}
			});
			return false;
		} catch (err) {
			throw err;
		}
	}

	//accessing the memory persistent address and parse the sections list with the insightDataSet into a json file
	// call function called unparse in DataManager to return a string then write it to persistent addres
	public addingToMemory(Manager: DataManager): Promise<string[]> {
		throw new Error("Method not implemented.");
	}

	//removing the file with same id from the memory persistent address
	public removeFromMemory(Manager: DataManager) {}
}
