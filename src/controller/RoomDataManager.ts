import { InsightDatasetKind, InsightError } from "./IInsightFacade";
import { Room } from "./Room";
import JSZip from "jszip";
import { DataManager } from "./DataManager";

import {
	getIndexTableNode,
	getFileTableNode,
	extractIndexTableData,
	extractFileTableData,
	htmlParser,
} from "./htmlparser";

export class RoomDataManager extends DataManager {
	public rooms: Room[];

	constructor(id: string, kind: InsightDatasetKind, numRow: number) {
		super(id, kind, numRow);
		this.rooms = [];
	}

	// require content as a base64 string of the zip file
	// return promise object that contains the folder named courses
	// throw InsightError when no courses folder found
	public async loadFolder(data: string): Promise<JSZip> {
		const zip = new JSZip();
		const loadedZip = await zip.loadAsync(data, { base64: true });

		if (Object.keys(loadedZip.files).length === 0) {
			throw new InsightError("The zip file is empty");
		}

		const campusFolder = loadedZip.folder("campus");

		if (campusFolder === null || Object.keys(campusFolder.files).length === 0) {
			throw new InsightError("No campus folder found in zip");
		}

		const discoverFolder = campusFolder.folder("discover");
		if (discoverFolder === null || Object.keys(discoverFolder.files).length === 0) {
			throw new InsightError("No discover folder found in campus folder");
		}

		const buildingFolder = discoverFolder.folder("buildings-and-classrooms");
		if (buildingFolder === null || Object.keys(buildingFolder.files).length === 0) {
			throw new InsightError("No buildings-and-classrooms folder found in discover folder");
		}

		return buildingFolder;
	}

	public async loadIndex(data: string): Promise<string> {
		const zip = new JSZip();
		const loadedIndex = await zip.loadAsync(data, { base64: true });

		const indexFile = loadedIndex.file("index.htm");
		if (!indexFile) {
			throw new InsightError("No index.htm file found");
		}

		const htmlContent = await indexFile.async("string");
		return htmlContent;
	}

	//require content as a base64 string of the zip file
	//zip file when decompress need to have a courses folder with all the Room ex: cpsc310, math100,etc
	//return promise object that doesn't need to return as the rooms will hold everything
	public async readZip(content: string): Promise<void> {
		try {
			const [indexFile, buildingFolder] = await Promise.all([this.loadIndex(content), this.loadFolder(content)]);

			// if (!buildingFolder || Object.keys(buildingFolder.files).length === 0) {
			// 	throw new InsightError("Building folder could not be loaded");
			// }

			const parsedIndex = htmlParser(indexFile);
			const buildingTable = getIndexTableNode(parsedIndex);
			if (buildingTable === null) {
				throw new InsightError("Index.htm does not have the required headers");
			}

			const buildingList = extractIndexTableData(buildingTable);

			// Process each building safely
			const buildingPromises = buildingList.map(async (building) => {
				const buildingFile = buildingFolder.file(`${building.shortname}.htm`);
				if (!buildingFile) {
					console.warn(`Building file for ${building.shortname} not found, skipping.`);
					return []; // skip
				}

				try {
					const buildingHtmlContent = await buildingFile.async("string");
					const buildingParsed = htmlParser(buildingHtmlContent);
					const roomTable = getFileTableNode(buildingParsed);

					// 🟡 If no <table> found, skip this building
					if (roomTable === null) {
						return [];
					}

					// Extract valid room data
					const roomsInBuilding = await extractFileTableData(roomTable, building);
					return roomsInBuilding;
				} catch (err) {
					throw new InsightError(`Failed to process building file for ${building.shortname}: ${err}`);
				}
			});

			const allRooms = await Promise.all(buildingPromises);

			this.rooms = allRooms.flat();
			this.insightDataset.numRows = this.rooms.length;

			if (this.rooms.length === 0) {
				throw new InsightError("No valid room data found in any building files");
			}
		} catch (err: any) {
			throw new InsightError(`Failed to load zip: ${err.message ?? err}`);
		}
	}

	public async unparsing(): Promise<string> {
		return this.unparsingFromRoom();
	}
	//return a stringified object that contains InsightDataset and the rooms
	private async unparsingFromRoom(): Promise<string> {
		const result = {
			InsightDataset: {
				id: this.insightDataset.id,
				kind: "rooms",
				numRow: this.insightDataset.numRows,
			},
			result: this.rooms,
		};

		return JSON.stringify(result);
	}
}
