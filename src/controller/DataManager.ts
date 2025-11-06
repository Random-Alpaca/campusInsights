import { InsightDatasetKind, InsightDataset } from "./IInsightFacade";

export abstract class DataManager {
	protected insightDataset: InsightDataset;
	//require content as a base64 string of the zip file
	//zip file when decompress need to have a courses folder with all the section ex: cpsc310, math100,etc
	//return promise object that doesn't need to return as the sections will hold everything
	constructor(id: string, kind: InsightDatasetKind, numRows: number) {
		this.insightDataset = {
			id,
			kind,
			numRows,
		};
	}
	public abstract readZip(content: string): Promise<void>;

	//return a stringified object that contains InsightDataset and the sections
	public abstract unparsing(): Promise<string>;
	public getInsightDataset(): InsightDataset {
		return this.insightDataset;
	}
}
