import { parse } from "parse5";
import { InsightError } from "./IInsightFacade";
import { Building } from "./BuildingInterface";
import { Room } from "./Room";
import { GeoResponse, fetchGeoLocation } from "./geolocation";

// Helper: recursively find all elements by tag name
export function htmlParser(html: string): any {
	return parse(html);
}
function getDescendantsByNodeName(node: any, nName: string, found: any[] = []): any[] {
	if (!node?.childNodes) return found;
	for (const child of node.childNodes) {
		if (child.nodeName === nName) {
			found.push(child);
		}
		getDescendantsByNodeName(child, nName, found);
	}
	return found;
}

// Helper: get text inside node (first non-empty)
function getTextContent(node: any): string {
	if (!node) return "";
	if (node.nodeName === "#text" && node.value.trim().length > 0) {
		return node.value.trim();
	}
	if (node.childNodes) {
		for (const child of node.childNodes) {
			const text = getTextContent(child);
			if (text.length > 0) return text;
		}
	}
	return "";
}

// ✅ Parse HTML and find all <table> nodes
function getTables(node: any): any[] {
	return getDescendantsByNodeName(node, "table");
}

/**
 * Extracts the valid index table (Code, Building, Address)
 */
export function getIndexTableNode(htmlparsed: any): any | null {
	const tables = getTables(htmlparsed);
	if (tables.length === 0) throw new InsightError("No table found in index.html");

	for (const table of tables) {
		const headers = getDescendantsByNodeName(table, "th")
			.map(getTextContent)
			.filter((t) => t.length > 0);
		const expected = ["Code", "Building", "Address"];
		const valid = expected.every((name) => headers.some((h) => h.toLowerCase().includes(name.toLowerCase())));
		if (valid) return table;
	}
	throw new InsightError("No valid table with required headers in index.html");
}

/**
 * Extracts the valid building file table (Room, Capacity, Furniture Type)
 */
export function getFileTableNode(htmlparsed: any): any | null {
	const tables = getTables(htmlparsed);
	if (tables.length === 0) throw new InsightError("No table found in building file");

	for (const table of tables) {
		const headers = getDescendantsByNodeName(table, "th")
			.map(getTextContent)
			.filter((t) => t.length > 0);
		const expected = ["Room", "Capacity", "Furniture"];
		const valid = expected.every((name) => headers.some((h) => h.toLowerCase().includes(name.toLowerCase())));
		if (valid) return table;
	}
	throw new InsightError("No valid table with required headers in building file");
}

/**
 * Extracts building data (Code, Building, Address) from index table
 */
export function extractIndexTableData(indexTable: any): Building[] {
	const rows = getDescendantsByNodeName(indexTable, "tr");
	const data: Building[] = [];

	for (const row of rows) {
		const cells = getDescendantsByNodeName(row, "td");

		// Get text by specific td class names
		const code = getTextFromChildNodes(cells, "views-field-field-building-code");
		const buildingName = getTextFromChildNodes(cells, "views-field-title");
		const address = getTextFromChildNodes(cells, "views-field-field-building-address");

		if (code && buildingName && address) {
			data.push({
				shortname: code,
				fullname: buildingName,
				address: address,
			});
		}
	}
	return data;
}

/**
 * Extracts room data (Room, Capacity, Furniture Type, Room Type, href) from building file
 */
export async function extractFileTableData(fileTable: any, building: Building): Promise<Room[]> {
	const rows = getDescendantsByNodeName(fileTable, "tr");
	const data: Room[] = [];
	let geo: GeoResponse = { lat: 0, lon: 0 };
	try {
		geo = await fetchGeoLocation(building.address);
	} catch (error) {
		throw new InsightError(`Failed to get geolocation for ${building.address}`);
	}

	for (const row of rows) {
		const cells = getDescendantsByNodeName(row, "td");

		const roomNumber = getTextFromChildNodes(cells, "views-field-field-room-number");
		const capacity = getTextFromChildNodes(cells, "views-field-field-room-capacity");
		const furniture = getTextFromChildNodes(cells, "views-field-field-room-furniture");
		const roomType = getTextFromChildNodes(cells, "views-field-field-room-type");
		const href = getHrefByClass(cells, "views-field-nothing");

		if (roomNumber && capacity && furniture && roomType && href) {
			data.push({
				fullname: building.fullname,
				shortname: building.shortname,
				number: roomNumber,
				name: `${building.shortname}-${roomNumber}`,
				address: building.address,
				lat: Number(geo.lat),
				lon: Number(geo.lon),
				seats: Number(capacity),
				type: roomType,
				furniture: furniture,
				href: href,
			});
		}
	}

	return data;
}

// === Helper functions for specific class lookups ===
function getTextFromChildNodes(cells: any[], className: string): string {
	for (const cell of cells) {
		const c = cell.attrs?.find((a: any) => a.name === "class")?.value || "";
		if (c.split(" ").includes(className) || c.includes(className)) {
			return getTextContent(cell);
		}
	}
	return "";
}

function getHrefByClass(cells: any[], className: string): string {
	for (const cell of cells) {
		const c = cell.attrs?.find((a: any) => a.name === "class")?.value || "";
		if (c.split(" ").includes(className) || c.includes(className)) {
			const aTag = getDescendantsByNodeName(cell, "a")[0];
			if (aTag) {
				const href = aTag.attrs?.find((a: any) => a.name === "href")?.value;
				if (href) return href;
			}
		}
	}
	return "";
}
function getnodeByAttributeValue(node: any, attrValue: string): any | null {
	if (!node) return null;
	if (node.attrs) {
		for (const attr of node.attrs) {
			if (attr.value === attrValue) {
				return node;
			}
		}
	}
	if (node.childNodes) {
		for (const child of node.childNodes) {
			const result = getnodeByAttributeValue(child, attrValue);
			if (result) return result;
		}
	}
	return null;
}
export function getPostalcode(htmlparsed: any): string {
	const zipcodeAttributeName = "ubc7-address-postal";
	const zipcodeNode = getnodeByAttributeValue(htmlparsed, zipcodeAttributeName);
	if (zipcodeNode) {
		return getTextContent(zipcodeNode);
	}
	return "";
}
