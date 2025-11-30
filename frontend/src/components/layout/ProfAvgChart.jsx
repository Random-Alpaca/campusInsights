// src/components/layout/charts/ProfAvgChart.jsx
import React, { useState, useEffect } from "react";
import { performQuery, listDatasets } from "../../api/fetchEndPoint";
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";

export default function ProfAvgChart({ refreshFlag }) {
	const [datasets, setDatasets] = useState([]); // sections-only datasets
	const [datasetId, setDatasetId] = useState(""); // selected dataset
	const [dept, setDept] = useState("");
	const [courseId, setCourseId] = useState("");
	const [data, setData] = useState([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(null);

	// Load datasets & filter to kind === "sections"
	useEffect(() => {
		async function load() {
			try {
				const result = await listDatasets(); // [{ id, kind, numRows }, ...]
				const sections = result.filter((ds) => ds.kind === "sections");
				setDatasets(sections);

				if (sections.length > 0) {
					setDatasetId(sections[0].id); // default to first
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
		if (!datasetId || !dept || !courseId) {
			setError("Please choose a dataset and fill dept + course id.");
			return;
		}

		setError(null);
		setLoading(true);

		const prefix = datasetId;
		const deptField = `${prefix}_dept`;
		const idField = `${prefix}_id`;
		const avgField = `${prefix}_avg`;
		const instrField = `${prefix}_instructor`;

		const query = {
			WHERE: {
				AND: [{ IS: { [deptField]: dept } }, { IS: { [idField]: courseId } }],
			},
			OPTIONS: {
				COLUMNS: [instrField, "profAvg"],
				ORDER: { dir: "DOWN", keys: ["profAvg"] },
				FORM: "TABLE",
			},
			TRANSFORMATIONS: {
				GROUP: [instrField],
				APPLY: [{ profAvg: { AVG: avgField } }],
			},
		};

		try {
			const result = await performQuery(query);
			const mapped = result.map((row) => ({
				prof: row[instrField] || "Unknown",
				avg: row.profAvg,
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
			<h3 className="text-xl font-semibold text-dark mb-4">Professor Average for a Class</h3>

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
					placeholder="dept (e.g. cpsc)"
					value={dept}
					onChange={(e) => setDept(e.target.value)}
				/>
				<input
					className="border rounded-xl px-3 py-2 text-sm"
					placeholder="course id (e.g. 310)"
					value={courseId}
					onChange={(e) => setCourseId(e.target.value)}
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
				<p className="text-light-grey text-sm">No data to display.</p>
			) : (
				<div className="h-64">
					<ResponsiveContainer width="100%" height="100%">
						<BarChart data={data}>
							<CartesianGrid strokeDasharray="3 3" />
							<XAxis dataKey="prof" interval={0} angle={-30} textAnchor="end" />
							<YAxis />
							<Tooltip />
							<Bar dataKey="avg" fill="#2aa4a8" />
						</BarChart>
					</ResponsiveContainer>
				</div>
			)}
		</div>
	);
}
