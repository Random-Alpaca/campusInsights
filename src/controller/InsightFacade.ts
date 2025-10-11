import { IInsightFacade, InsightDataset, InsightDatasetKind, InsightError, InsightResult } from "./IInsightFacade";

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
		if(!query || query === null || query === "" || typeof query !== "object") {    //Copilot suggested !query condition
			throw new InsightError("Query is null or empty");
		}
		const queryObject : object = query as object;
		if(!query.hasOwnProperty("WHERE") || !query.hasOwnProperty("OPTIONS")) {      //Copilot suggested conditions
			throw new InsightError("Query is missing WHERE or OPTIONS");
		}
		if(Object.keys(query).length !== 2) {                                         //Copilot suggested condition
			throw new InsightError("Query has extra properties");
		}

		const queryWhere : object = (queryObject as any).WHERE;						  //Copilot suggested casting
		const queryOptions : object = (queryObject as any).OPTIONS;	 				  //Copilot suggested casting
		const dataObjects : object[] = [];  								// TODO: I have no clue what goes here

		const filteredData: InsightResult[] = await this.filterProcessStep(queryWhere, dataObjects);
		const sortedData: InsightResult[] = await this.sortStep(filteredData, query);
		return sortedData;

	}

	private async filterProcessStep(query: object, listofData: object[]): Promise<InsightResult[]> {
		
		throw new Error(`InsightFacadeImpl::performQuery() is unimplemented! - query=${query};`);
	}
	private async sortStep(data: InsightResult[], query: unknown): Promise<InsightResult[]> {
		throw new Error(`InsightFacadeImpl::performQuery() is unimplemented! - query=${query};`);
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::listDatasets is unimplemented!`);
	}
}
