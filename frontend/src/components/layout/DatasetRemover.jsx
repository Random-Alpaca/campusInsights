import React, { useEffect, useState } from "react";
import { listDatasets, removeDataset } from "../../api/fetchEndPoint";

export default function DatasetRemover({ refreshFlag, onRemoved }) {
	const [datasets, setDatasets] = useState([]);
	const [selectedId, setSelectedId] = useState("");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(null);
	const [message, setMessage] = useState(null);

	// Load dataset IDs on mount
	useEffect(() => {
		async function load() {
			const result = await listDatasets();
			setDatasets(result);

			if (result.length > 0) {
				setSelectedId(result[0].id);
			}
		}
		load();
	}, [refreshFlag]);

	const handleDelete = async () => {
		if (!selectedId) {
			setError("Please select a dataset to remove.");
			return;
		}

		try {
			setLoading(true);
			setError(null);
			setMessage(null);

			await removeDataset(selectedId);

			setMessage(`Dataset "${selectedId}" removed successfully!`);

			// Refresh dropdown list locally
			setDatasets((prev) => prev.filter((ds) => ds.id !== selectedId));

			// Tell parent to refresh list
			if (onRemoved) onRemoved();
		} catch (err) {
			setError(err.message);
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="mt-10 max-w-xl mx-auto">
			<h2 className="text-2xl font-semibold mb-4 text-dark">Remove Dataset</h2>

			{/* Dropdown */}
			<select
				className="w-full border rounded-xl px-3 py-2 bg-white"
				value={selectedId}
				onChange={(e) => setSelectedId(e.target.value)}
			>
				<option value="">Select a dataset...</option>
				{datasets.map((ds) => (
					<option key={ds.id} value={ds.id}>
						{ds.id}
					</option>
				))}
			</select>

			{/* Error or success messages */}
			{error && <p className="mt-3 text-red-500">{error}</p>}
			{message && <p className="mt-3 text-dark-green">{message}</p>}

			{/* Delete button */}
			<button
				onClick={handleDelete}
				disabled={loading}
				className="mt-5 w-full rounded-full bg-gradient-to-r from-light-green to-dark-green text-white py-2 font-medium disabled:opacity-50"
			>
				{loading ? "Removing..." : "Remove Dataset"}
			</button>
		</div>
	);
}
