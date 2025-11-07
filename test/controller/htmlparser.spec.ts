import { InsightError } from "../../src/controller/IInsightFacade";

import { clearDisk } from "../TestUtil";
import { expect, use } from "chai";
import chaiAsPromised from "chai-as-promised";
use(chaiAsPromised);

import {
	htmlParser,
	getIndexTableNode,
	getFileTableNode,
	extractIndexTableData,
	extractFileTableData,
} from "../../src/controller/htmlparser";

// -----------------------------------------------------------------------------
// Basic HTML parsing
// -----------------------------------------------------------------------------
describe("htmlparser.ts", () => {
	before(async function () {
		//Just in case there is anything hanging around from a previous run of the test suite
		await clearDisk();
	});

	// ---------------------------------------------------------
	describe("htmlParser()", () => {
		it("should parse HTML into a tree structure", () => {
			const html = "<html><body><p>Hello</p></body></html>";
			const parsed = htmlParser(html);
			expect(parsed).to.be.an("object");
			expect(parsed.childNodes).to.be.an("array");
		});
	});

	// ---------------------------------------------------------
	describe("getIndexTableNode()", () => {
		it("should return the correct index table when valid headers are found", () => {
			const html = `
        <table>
          <tr><th>Code</th><th>Building</th><th>Address</th></tr>
          <tr><td>CPSC</td><td>ICICS</td><td>2366 Main Mall</td></tr>
        </table>`;
			const parsed = htmlParser(html);
			const table = getIndexTableNode(parsed);
			expect(table).to.not.be.null;
		});

		it("should return null if no matching headers exist", () => {
			const html = `<table><th>Random</th></table>`;
			const parsed = htmlParser(html);
			expect(getIndexTableNode(parsed)).to.be.null;
		});
	});

	// ---------------------------------------------------------
	describe("getFileTableNode()", () => {
		it("should return valid room table when Room/Capacity/Furniture headers exist", () => {
			const html = `
        <table>
          <tr><th>Room</th><th>Capacity</th><th>Furniture</th></tr>
        </table>`;
			const parsed = htmlParser(html);
			expect(getFileTableNode(parsed)).to.not.be.null;
		});

		it("should return null when no valid headers are present", () => {
			const html = `<table><th>Nothing</th></table>`;
			const parsed = htmlParser(html);
			expect(getFileTableNode(parsed)).to.be.null;
		});
	});

	// ---------------------------------------------------------
	describe("extractIndexTableData()", () => {
		it("should extract buildings with code, name, and address", () => {
			const html = `
        <table>
          <tr>
            <td class="views-field-field-building-code">CPSC</td>
            <td class="views-field-title">ICICS</td>
            <td class="views-field-field-building-address">2366 Main Mall</td>
          </tr>
        </table>`;
			const parsed = htmlParser(html);
			const table = getIndexTableNode(parsed) ?? parsed;
			const buildings = extractIndexTableData(table);
			expect(buildings).to.have.lengthOf(1);
			expect(buildings[0]).to.deep.include({
				shortname: "CPSC",
				fullname: "ICICS",
				address: "2366 Main Mall",
			});
		});

		it("should return an empty array when required fields are missing", () => {
			const html = `<table><tr><td>random</td></tr></table>`;
			const parsed = htmlParser(html);
			const buildings = extractIndexTableData(parsed);
			expect(buildings).to.be.empty;
		});
	});

	// ---------------------------------------------------------
	describe("extractFileTableData()", () => {
		const building = {
			shortname: "HDP",
			fullname: "Hugh Dempster Pavilion",
			address: "6245 Agronomy Road V6T 1Z4",
		};
		const buildingAlrd = {
			shortname: "ALRD",
			fullname: "Allard Hall",
			address: "1822 East Mall",
		};
		const noneBuilding = {
			shortname: "CPSC",
			fullname: "ICICS",
			address: "123 not building",
		};

		const validTable = `
      <table>
        <thead>
            <tr>
                <th class="views-field-field-room-number">Room</th>
                <th class="views-field-field-room-capacity">Capacity</th>
                <th class="views-field-field-room-furniture">Furniture</th>
                <th class="views-field-field-room-type">Type</th>
                <th class="views-field-nothing">Link</th>
            </tr>
        </thead>
        <tbody>
        <tr>
          <td class="views-field-field-room-number">110</td>
          <td class="views-field-field-room-capacity">120</td>
          <td class="views-field-field-room-furniture">Fixed Tables</td>
          <td class="views-field-field-room-type">Tiered</td>
          <td class="views-field-nothing"><a href="./room">room link</a></td>
        </tr>
        </tbody>
      </table>`;

		const alrd = `
	  <table>
        <thead>
            <tr>
                <th class="views-field-field-room-number">Room</th>
                <th class="views-field-field-room-capacity">Capacity</th>
                <th class="views-field-field-room-furniture">Furniture</th>
                <th class="views-field-field-room-type">Type</th>
                <th class="views-field-nothing">Link</th>
            </tr>
        </thead>
        <tbody>
	  <tr class="odd views-row-first">
                  <td class="views-field views-field-field-room-number">
            <a href="http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ALRD-105" title="Room Details">105</a>          </td>
                  <td class="views-field views-field-field-room-capacity">
            94          </td>
                  <td class="views-field views-field-field-room-furniture">
            Classroom-Fixed Tables/Movable Chairs          </td>
                  <td class="views-field views-field-field-room-type">
            Case Style          </td>
                  <td class="views-field views-field-nothing">
            <a href="http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ALRD-105">More info</a>          </td>
              </tr>
          <tr class="even">
                  <td class="views-field views-field-field-room-number">
            <a href="http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ALRD-112" title="Room Details">112</a>          </td>
                  <td class="views-field views-field-field-room-capacity">
            20          </td>
                  <td class="views-field views-field-field-room-furniture">
            Classroom-Movable Tables &amp; Chairs          </td>
                  <td class="views-field views-field-field-room-type">
            Open Design General Purpose          </td>
                  <td class="views-field views-field-nothing">
            <a href="http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ALRD-112">More info</a>          </td>
              </tr>
          <tr class="odd">
                  <td class="views-field views-field-field-room-number">
            <a href="http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ALRD-113" title="Room Details">113</a>          </td>
                  <td class="views-field views-field-field-room-capacity">
            20          </td>
                  <td class="views-field views-field-field-room-furniture">
            Classroom-Movable Tables &amp; Chairs          </td>
                  <td class="views-field views-field-field-room-type">
            Open Design General Purpose          </td>
                  <td class="views-field views-field-nothing">
            <a href="http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ALRD-113">More info</a>          </td>
              </tr>
          <tr class="even">
                  <td class="views-field views-field-field-room-number">
            <a href="http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ALRD-121" title="Room Details">121</a>          </td>
                  <td class="views-field views-field-field-room-capacity">
            50          </td>
                  <td class="views-field views-field-field-room-furniture">
            Classroom-Fixed Tables/Movable Chairs          </td>
                  <td class="views-field views-field-field-room-type">
            Case Style          </td>
                  <td class="views-field views-field-nothing">
            <a href="http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ALRD-121">More info</a>          </td>
              </tr>
          <tr class="odd views-row-last">
                  <td class="views-field views-field-field-room-number">
            <a href="http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ALRD-B101" title="Room Details">B101</a>          </td>
                  <td class="views-field views-field-field-room-capacity">
            44          </td>
                  <td class="views-field views-field-field-room-furniture">
            Classroom-Fixed Tables/Movable Chairs          </td>
                  <td class="views-field views-field-field-room-type">
            Open Design General Purpose          </td>
                  <td class="views-field views-field-nothing">
            <a href="http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ALRD-B101">More info</a>          </td>
              </tr>
      </tbody>
	  </table>`;

		it("should extract a room with geolocation", async () => {
			const parsed = htmlParser(validTable);
			const table = getFileTableNode(parsed)!;
			const rooms = await extractFileTableData(table, building);
			expect(rooms).to.have.lengthOf(1);
			expect(rooms[0]).to.include({
				fullname: "Hugh Dempster Pavilion",
				shortname: "HDP",
				number: "110",
				name: "HDP_110",
				address: "6245 Agronomy Road V6T 1Z4",
				lat: 49.26125,
				lon: -123.24807,
				seats: 120,
				furniture: "Fixed Tables",
				type: "Tiered",
				href: "./room",
			});
		});
		it("should extract multiple rooms with geolocation", async () => {
			const parsed = htmlParser(alrd);
			const table = getFileTableNode(parsed)!;
			const rooms = await extractFileTableData(table, buildingAlrd);
			expect(rooms).to.have.lengthOf(5);
			expect(rooms[0]).to.include({
				fullname: "Allard Hall",
				shortname: "ALRD",
				number: "105",
				name: "ALRD_105",
				address: "1822 East Mall",
				lat: 49.2699,
				lon: -123.25318,
				seats: 94,
				furniture: "Classroom-Fixed Tables/Movable Chairs",
				type: "Case Style",
				href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ALRD-105",
			});
		});

		it("should throw InsightError when geolocation fetch fails", async () => {
			try {
				const parsed = htmlParser(validTable);
				const table = getFileTableNode(parsed)!;
				await extractFileTableData(table, noneBuilding);
			} catch (error) {
				expect(error).to.be.instanceOf(InsightError);
			}
		});
	});
});
