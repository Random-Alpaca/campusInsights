/// src/components/layout/charts/DeptPassFailChart.jsx
import React, { useState, useEffect } from "react";
import { performQuery, listDatasets } from "../../api/fetchEndPoint"; // make sure path + casing match your file
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ResponsiveContainer } from "recharts";

export default function DeptPassFailChart({ refreshFlag }) {
	const [datasets, setDatasets] = useState([]); // only "sections" datasets
	const [datasetId, setDatasetId] = useState(""); // selected dataset
	const [startYear, setStartYear] = useState("");
	const [endYear, setEndYear] = useState("");
	const [data, setData] = useState([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(null);

	// Load datasets (sections only) whenever refreshFlag changes
	useEffect(() => {
		async function load() {
			try {
				const result = await listDatasets(); // [{ id, kind, numRows }, ...]
				const sections = result.filter((ds) => ds.kind === "sections");
				setDatasets(sections);

				if (sections.length > 0) {
					setDatasetId(sections[0].id); // default select first
				} else {
					setDatasetId("");
				}
			} catch (e) {
				setError("Failed to load datasets.");
			}
		}
		load();
	}, [refreshFlag]);

	async function handleRun() {
		if (!datasetId || !startYear || !endYear) {
			setError("Please choose a dataset and fill both years (same year for single year).");
			return;
		}

		setError(null);
		setLoading(true);

		const prefix = datasetId;
		const deptField = `${prefix}_dept`;
		const yearField = `${prefix}_year`;
		const passField = `${prefix}_pass`;
		const failField = `${prefix}_fail`;
		const auditField = `${prefix}_audit`;

		const sy = Number(startYear);
		const ey = Number(endYear);
		const query =
			sy === ey
				? {
						WHERE: {
							GT: { [yearField]: sy }, // year > sy-1  → year >= sy
						},
						OPTIONS: {
							COLUMNS: [deptField, "totalPass", "totalFail", "totalAudit"],
							ORDER: { dir: "DOWN", keys: ["totalPass"] },
							FORM: "TABLE",
						},
						TRANSFORMATIONS: {
							GROUP: [deptField],
							APPLY: [
								{ totalPass: { SUM: passField } },
								{ totalFail: { SUM: failField } },
								{ totalAudit: { SUM: auditField } },
							],
						},
					}
				: {
						WHERE: {
							AND: [
								{ GT: { [yearField]: sy - 1 } }, // year > sy-1  → year >= sy
								{ LT: { [yearField]: ey + 1 } }, // year < ey+1  → year <= ey
							],
						},
						OPTIONS: {
							COLUMNS: [deptField, "totalPass", "totalFail", "totalAudit"],
							ORDER: { dir: "DOWN", keys: ["totalPass"] },
							FORM: "TABLE",
						},
						TRANSFORMATIONS: {
							GROUP: [deptField],
							APPLY: [
								{ totalPass: { SUM: passField } },
								{ totalFail: { SUM: failField } },
								{ totalAudit: { SUM: auditField } },
							],
						},
					};

		try {
			const result = await performQuery(query);
			const top = result.slice(0, 15);
			const mapped = top.map((row) => ({
				dept: row[deptField],
				pass: row.totalPass,
				fail: row.totalFail,
				audit: row.totalAudit,
			}));
			setData(mapped);
		} catch (e) {
			setError(e.message || "Query failed.");
			setData([]);
		} finally {
			setLoading(false);
		}
	}

	return (
		<div>
			<h3 className="text-xl font-semibold text-dark mb-4">Department Pass/Fail/Audit Comparison</h3>

			{/* Controls */}
			<div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
				{/* Dataset dropdown (sections only) */}
				<select
					className="border rounded-xl px-3 py-2 text-sm"
					value={datasetId}
					onChange={(e) => setDatasetId(e.target.value)}
				>
					{datasets.length === 0 && <option value="">No section datasets</option>}
					{datasets.map((ds) => (
						<option key={ds.id} value={ds.id}>
							{ds.id} (sections)
						</option>
					))}
				</select>

				<input
					className="border rounded-xl px-3 py-2 text-sm"
					placeholder="start year"
					value={startYear}
					onChange={(e) => setStartYear(e.target.value)}
				/>
				<input
					className="border rounded-xl px-3 py-2 text-sm"
					placeholder="end year"
					value={endYear}
					onChange={(e) => setEndYear(e.target.value)}
				/>
				<button
					onClick={handleRun}
					disabled={loading}
					className="rounded-full bg-gradient-to-r from-light-green to-dark-green text-white text-sm font-medium px-4 py-2 disabled:opacity-50"
				>
					{loading ? "Running..." : "Run"}
				</button>
			</div>

			{error && <p className="text-red-500 text-sm mb-3">{error}</p>}

			{data.length === 0 ? (
				<p className="text-light-grey text-sm">No data to display, choose different year range</p>
			) : (
				<div className="h-72">
					<ResponsiveContainer width="100%" height="100%">
						<BarChart data={data}>
							<CartesianGrid strokeDasharray="3 3" />
							<XAxis dataKey="dept" interval={0} angle={-30} textAnchor="end" />
							<YAxis />
							<Tooltip />
							<Legend />
							<Bar dataKey="pass" stackId="a" fill="#2aa4a8" />
							<Bar dataKey="fail" stackId="a" fill="#f97373" />
							<Bar dataKey="audit" stackId="a" fill="#636363" />
						</BarChart>
					</ResponsiveContainer>
				</div>
			)}
		</div>
	);
}
