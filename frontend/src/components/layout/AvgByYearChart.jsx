// src/components/layout/charts/AvgByYearChart.jsx
import React, { useState, useEffect } from "react";
import { performQuery, listDatasets } from "../../api/fetchEndPoint";
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";

export default function AvgByYearChart({ refreshFlag }) {
	const [datasets, setDatasets] = useState([]); // all section datasets
	const [datasetId, setDatasetId] = useState(""); // selected dataset id
	const [dept, setDept] = useState("");
	const [courseId, setCourseId] = useState("");
	const [startYear, setStartYear] = useState("");
	const [endYear, setEndYear] = useState("");
	const [data, setData] = useState([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(null);

	// Load datasets and filter to kind === "sections"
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

	const handleQuery = async () => {
		if (!datasetId || !dept || !courseId || !startYear || !endYear) {
			setError("Please fill all fields.");
			return;
		}

		setLoading(true);
		setError(null);

		// The query keys use the dataset id as prefix, e.g. "courses_dept"
		const prefix = datasetId;
		const deptField = `${prefix}_dept`;
		const idField = `${prefix}_id`;
		const yearField = `${prefix}_year`;
		const avgField = `${prefix}_avg`;

		const sy = Number(startYear);
		const ey = Number(endYear);

		const query = {
			WHERE: {
				AND: [
					{ IS: { [deptField]: dept } },
					{ IS: { [idField]: courseId } },
					{ GT: { [yearField]: sy - 1 } },
					{ LT: { [yearField]: ey + 1 } },
				],
			},
			OPTIONS: {
				COLUMNS: [yearField, "yearAvg"],
				ORDER: yearField,
				FORM: "TABLE",
			},
			TRANSFORMATIONS: {
				GROUP: [yearField],
				APPLY: [{ yearAvg: { AVG: avgField } }],
			},
		};

		try {
			const result = await performQuery(query);
			// Map query result into chart data
			const mapped = result.map((row) => ({
				year: row[yearField],
				avg: row.yearAvg,
			}));
			setData(mapped);
		} catch (e) {
			setError(e.message || "Query failed.");
			setData([]);
		} finally {
			setLoading(false);
		}
	};

	return (
		<div>
			<h3 className="text-xl font-semibold text-dark mb-4">Average Grade by Year</h3>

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
					onClick={handleQuery}
					disabled={loading}
					className="rounded-full bg-gradient-to-r from-light-green to-dark-green text-white text-sm font-medium px-4 py-2 disabled:opacity-50"
				>
					{loading ? "Running..." : "Run"}
				</button>
			</div>

			{error && <p className="text-red-500 text-sm mb-3">{error}</p>}

			{/* Chart */}
			{data.length === 0 ? (
				<p className="text-light-grey text-sm">No data to display.</p>
			) : (
				<div className="h-64">
					<ResponsiveContainer width="100%" height="100%">
						<LineChart data={data}>
							<CartesianGrid strokeDasharray="3 3" />
							<XAxis dataKey="year" />
							<YAxis />
							<Tooltip />
							<Line type="monotone" dataKey="avg" stroke="#2aa4a8" strokeWidth={2} dot={{ r: 3 }} />
						</LineChart>
					</ResponsiveContainer>
				</div>
			)}
		</div>
	);
}
