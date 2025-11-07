import { InsightDatasetKind, InsightError } from "./IInsightFacade";
import { Section } from "./section";
import JSZip from "jszip";
import { DataManager } from "./DataManager";
export class SectionDataManager extends DataManager {
	public sections: Section[];

	constructor(id: string, kind: InsightDatasetKind, numRow: number) {
		super(id, kind, numRow);
		this.sections = [];
	}

	// require content as a base64 string of the zip file
	// return promise object that contains the folder named courses
	// throw InsightError when no courses folder found
	public async loadFolder(data: string): Promise<JSZip> {
		const zip = new JSZip();
		const loadedZip = await zip.loadAsync(data, { base64: true });

		const coursesFolder = loadedZip.folder("courses");
		if (!coursesFolder) {
			throw new InsightError("No courses folder found in zip");
		}
		return coursesFolder;
	}

	//require a folder from loadFolder function
	//return an array of files in the folder
	public itteratingfolder(folder: JSZip): JSZip.JSZipObject[] {
		const files: JSZip.JSZipObject[] = [];
		folder.forEach((relativePath, file) => {
			if (!file.dir) {
				files.push(file);
			}
		});
		if (files.length === 0) {
			throw new InsightError("Empty courses folder");
		}
		return files;
	}

	//require content as a base64 string of the zip file
	//zip file when decompress need to have a courses folder with all the section ex: cpsc310, math100,etc
	//return promise object that doesn't need to return as the sections will hold everything
	public async readZip(content: string): Promise<void> {
		try {
			const loadedFolder = await this.loadFolder(content);
			const filesToParse = this.itteratingfolder(loadedFolder);
			const sectionArrays = await Promise.all(
				filesToParse.map(async (file) => {
					try {
						const data = await file.async("string");
						const parsed = JSON.parse(data);
						return await this.parsingIntoSection(parsed);
					} catch (err) {
						throw new InsightError(`Failed to parse file ${file.name}: ${err}`);
					}
				})
			);
			this.sections = sectionArrays.flat();
			this.insightDataset.numRows = this.sections.length;
		} catch (err: any) {
			throw new InsightError(`Failed to load folder: ${err}`);
		}
	}

	//require parsed data from file in course, check for valid section by checking all required keys are present
	//return promise object that contains an array of sections
	private isValidSection(entry: any): boolean {
		const requiredKeys = ["Subject", "id", "Year", "Audit", "Pass", "Fail", "Avg", "Course", "Title", "Professor"];
		const hasAllKeys = requiredKeys.every((key) => key in entry);
		return hasAllKeys;
	}

	//require parsed data from file in course
	//return promise object that contains an array of sections
	public async parsingIntoSection(parsed: any): Promise<Section[]> {
		return new Promise<Section[]>((resolve, reject) => {
			if (parsed.result.length === 0) {
				return resolve([]);
			}
			if (!Array.isArray(parsed.result)) {
				return reject(new InsightError("Invalid JSON structure"));
			}

			const sections: Section[] = [];
			for (const entry of parsed.result) {
				if (this.isValidSection(entry)) {
					const newSection = {
						dept: entry.Subject,
						id: entry.Course,
						avg: entry.Avg,
						instructor: entry.Professor,
						title: entry.Title,
						pass: entry.Pass,
						fail: entry.Fail,
						audit: entry.Audit,
						uuid: entry.id.toString(),
						year: parseInt(entry.Year, 10),
					};
					sections.push(newSection);
				}
			}

			resolve(sections);
		});
	}

	public async unparsing(): Promise<string> {
		return this.unparsingFromSection();
	}
	//return a stringified object that contains InsightDataset and the sections
	private async unparsingFromSection(): Promise<string> {
		const result = {
			InsightDataset: {
				id: this.insightDataset.id,
				kind: this.insightDataset.kind,
				numRow: this.insightDataset.numRows,
			},
			result: this.sections,
		};

		return JSON.stringify(result);
	}
}
