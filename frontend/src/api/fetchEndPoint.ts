import { InsightDatasetKind, InsightDataset } from "../../../src/controller/IInsightFacade";

const API_BASE = "http://localhost:4321/V2";

export async function addDataset(id: string, file: File, kind: InsightDatasetKind): Promise<{ result: string[] }> {
	const buffer = await file.arrayBuffer();

	const res = await fetch(`${API_BASE}/dataset/${encodeURIComponent(id)}/${kind}`, {
		method: "POST",
		headers: {
			"Content-Type": "application/x-zip-compressed",
		},
		body: buffer,
	});

	if (!res.ok) {
		let msg = `Upload failed with status ${res.status}`;
		try {
			const body = await res.json();
			if (body.error) msg = body.error;
		} catch {}
		throw new Error(msg);
	}

	const data = await res.json(); // <— PARSE JSON HERE
	console.log("addDataset JSON:", data);
	return data; // <— RETURN JSON
}
export async function listDatasets(): Promise<InsightDataset[]> {
	const res = await fetch(`${API_BASE}/datasets`);

	if (!res.ok) {
		throw new Error(`Failed to fetch datasets: ${res.status}`);
	}

	const data = await res.json(); // { result: InsightDataset[] }
	return data.result; // InsightDataset[]
}
export async function removeDataset(id: string) {
	const res = await fetch(`http://localhost:4321/V2/dataset/${id}`, {
		method: "DELETE",
	});

	if (!res.ok) {
		const body = await res.json().catch(() => ({}));
		throw new Error(body.error || `Failed to delete dataset: ${res.status}`);
	}

	const data = await res.json(); // { result: "datasetId" }
	return data.result;
}
export async function performQuery(query: unknown) {
	const res = await fetch(`${API_BASE}/query`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
		},
		body: JSON.stringify(query),
	});

	if (!res.ok) {
		let msg = `Query failed with status ${res.status}`;
		try {
			const body = await res.json();
			if (body.error) msg = body.error;
		} catch (e) {}
		throw new Error(msg);
	}

	const data = await res.json(); // { result: [...] }
	return data.result;
}
