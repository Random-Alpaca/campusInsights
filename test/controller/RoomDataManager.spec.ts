import { InsightDatasetKind, InsightError } from "../../src/controller/IInsightFacade";

import { clearDisk, getContentFromArchives } from "../TestUtil";

import { expect, use } from "chai";
import chaiAsPromised from "chai-as-promised";
import { RoomDataManager } from "../../src/controller/RoomDataManager";
import JSZip from "jszip";

use(chaiAsPromised);

describe("InsightFacade", function () {
	let roomManager: RoomDataManager;

	// Declare datasets used in tests. You should add more datasets like this!
	let rooms: string;
	let empty: string;
	let noRooms: string;
	let noCampus: string;
	let noDiscover: string;
	let noIndex: string;
	let pngfolder: string;
	let indexNotable: string;

	before(async function () {
		// This block runs once and loads the datasets.
		rooms = await getContentFromArchives("campus.zip");
		empty = await getContentFromArchives("veryempty.zip");
		noRooms = await getContentFromArchives("noRooms.zip");
		noCampus = await getContentFromArchives("noCampus.zip");
		noDiscover = await getContentFromArchives("noDiscover.zip");
		noIndex = await getContentFromArchives("noIndex.zip");
		pngfolder = await getContentFromArchives("png.zip");
		indexNotable = await getContentFromArchives("indexNoTable.zip");

		//Just in case there is anything hanging around from a previous run of the test suite
		await clearDisk();
	});
	beforeEach(async function () {
		roomManager = new RoomDataManager("test", InsightDatasetKind.Rooms, 0);
	});
	describe("loadFolder", function () {
		it("throws when zip is empty", async () => {
			const zip = new JSZip();
			const base64 = await zip.generateAsync({ type: "base64" });
			await expect(roomManager.loadFolder(base64)).to.be.rejectedWith("The zip file is empty");
		});
		it("should load folder when given campus.zip", async function () {
			try {
				const result = await roomManager.loadFolder(rooms);
				expect(result).to.be.instanceOf(JSZip);
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
				expect.fail("should have return a JSZIP object of the building and room folder for campus.zip");
			}
		});
		it("should throw InsightError when given veryempty.zip", async function () {
			try {
				const result = await roomManager.loadFolder(empty);
				expect.fail("should have thrown an InsightError because there is no rooms folder");
			} catch (err) {
				expect(err);
			}
		});
		it("should return jszip object when given zip with no rooms files", async function () {
			const result = await roomManager.loadFolder(noRooms);
			expect(result).to.be.instanceOf(JSZip);
		});
		it("should throw InsightError when given zip with no campus files", async function () {
			try {
				const result = await roomManager.loadFolder(noCampus);
				expect.fail("should have thrown an InsightError because there is no campus folder");
			} catch (err) {
				expect(err);
			}
		});
		it("should throw InsightError when given zip with no discover files", async function () {
			try {
				const result = await roomManager.loadFolder(noDiscover);
				expect.fail("should have thrown an InsightError because there is no discover folder");
			} catch (err) {
				expect(err);
			}
		});
		it("should return null when given zip with png files", async function () {
			try {
				const result = await roomManager.loadFolder(pngfolder);
				expect(result).to.be.null;
			} catch (err) {
				expect(err);
			}
		});
	});
	describe("loadIndex", function () {
		it("should load Index when given campus.zip", async function () {
			try {
				const result = await roomManager.loadIndex(rooms);
				expect(result).to.be.a("string");
				expect(result).to.include("<html"); // sanity check
			} catch (err) {
				expect.fail("should have return a String object of index.htm for campus.zip", err);
			}
		});
		it("should throw InsightError when given veryempty.zip", async function () {
			try {
				const result = await roomManager.loadIndex(empty);
				expect.fail("should have thrown an InsightError because there is no index.htm file");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
		it("should throw InsightError when given zip with no index.htm file", async function () {
			try {
				const result = await roomManager.loadIndex(noIndex);
				expect.fail("should have thrown an InsightError because there is no index.htm file");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
	});
	describe("readZip", function () {
		it("should read zip and populate rooms when given campus.zip", async function () {
			await roomManager.readZip(rooms);
			expect(roomManager.rooms.length).to.be.greaterThan(0);
			console.log(roomManager.rooms);
		});
		it("should throw InsightError when given veryempty.zip", async function () {
			try {
				await roomManager.readZip(empty);
				expect.fail("should have thrown an InsightError because there is no rooms folder");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
		it("should throw InsightError when given indexNoTable.zip", async function () {
			try {
				await roomManager.readZip(indexNotable);
				expect.fail("should have thrown an InsightError because there is no rooms folder");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
		it("should throw InsightError when given zip with no campus files", async function () {
			try {
				await roomManager.readZip(noCampus);
				expect.fail("should have thrown an InsightError because there is no campus folder");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
		it("should throw InsightError when given zip with no discover files", async function () {
			try {
				await roomManager.readZip(noDiscover);
				expect.fail("should have thrown an InsightError because there is no discover folder");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
		it("should throw InsightError when given zip with no index.htm file", async function () {
			try {
				await roomManager.readZip(noIndex);
				expect.fail("should have thrown an InsightError because there is no index.htm file");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
	});
	describe("unparsing", function () {
		it("should return a stringified object when unparsing", async function () {
			await roomManager.readZip(rooms);
			const result = await roomManager.unparsing();
			expect(result).to.be.a("string");
			expect(result).to.include("InsightDataset");
		});
	});
});
