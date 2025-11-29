import { useEffect, useState } from "react";
import { listDatasets } from "../../api/fetchEndPoint";

export default function DatasetList({ refreshFlag }) {
	const [datasets, setDatasets] = useState([]);

	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);

	useEffect(() => {
		async function load() {
			try {
				setLoading(true);
				setError(null);
				const result = await listDatasets(); // returns InsightDataset[]
				setDatasets(result);
			} catch (err) {
				setError(err.message ?? "Failed to load datasets");
			} finally {
				setLoading(false);
			}
		}

		load();
	}, [refreshFlag]);

	if (loading) {
		return <p className="mt-10 text-center text-light-grey">Loading datasets...</p>;
	}

	if (error) {
		return <p className="mt-10 text-center text-red-500">{error}</p>;
	}

	return (
		<div className="mt-10 max-w-xl mx-auto">
			<h2 className="text-2xl font-semibold mb-4 text-dark">Available Datasets</h2>

			<div className="bg-white rounded-2xl shadow-md border border-off-white p-4">
				{datasets.length === 0 ? (
					<p className="text-light-grey text-sm">No datasets uploaded yet.</p>
				) : (
					<div className="max-h-64 overflow-y-auto space-y-3 pr-1">
						{datasets.map((ds) => (
							<div
								key={ds.id}
								className="p-3 rounded-xl border border-off-white bg-off-white flex justify-between items-center"
							>
								<div>
									<p className="text-dark font-medium">{ds.id}</p>
									<p className="text-xs text-light-grey">
										{ds.kind} • {ds.numRows} rows
									</p>
								</div>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
