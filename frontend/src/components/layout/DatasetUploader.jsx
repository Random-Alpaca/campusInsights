import React, { useState } from "react";
import { addDataset } from "../../api/fetchEndPoint";
import { InsightDatasetKind } from "../../../../src/controller/IInsightFacade";

export default function DatasetUploader({ onUploaded }) {
	const [id, setId] = useState("");
	const [kind, setKind] = useState(InsightDatasetKind.Sections);
	const [file, setFile] = useState(null);
	const [isDragging, setIsDragging] = useState(false);
	const [message, setMessage] = useState(null);
	const [error, setError] = useState(null);
	const [loading, setLoading] = useState(false);

	const handleDragOver = (e) => {
		e.preventDefault();
		setIsDragging(true);
	};

	const handleDragLeave = (e) => {
		e.preventDefault();
		setIsDragging(false);
	};

	const handleDrop = async (e) => {
		e.preventDefault();
		setIsDragging(false);

		const droppedFile = e.dataTransfer.files[0];
		if (!droppedFile || !droppedFile.name.endsWith(".zip")) {
			setError("Please drop a .zip file.");
			return;
		}

		setFile(droppedFile);
		setError(null);
		setMessage(null);

		if (id.trim() === "") {
			setError("Please enter a dataset ID first.");
			return;
		}

		try {
			setLoading(true);
			const res = await addDataset(id.trim(), droppedFile, kind);
			setMessage(`Dataset uploaded! Result: ${JSON.stringify(res.result)}`);
			if (onUploaded) {
				onUploaded();
			}
		} catch (err) {
			setError(err.message);
		} finally {
			setLoading(false);
		}
	};

	const handleFileSelect = (e) => {
		const selectedFile = e.target.files[0];
		if (selectedFile && selectedFile.name.endsWith(".zip")) {
			setFile(selectedFile);
			setError(null);
			setMessage(null);
		} else {
			setError("Only .zip files allowed.");
		}
	};

	const handleManualUpload = async () => {
		if (!file) {
			setError("Select a .zip file first.");
			return;
		}
		if (!id.trim()) {
			setError("Please enter a dataset ID first.");
			return;
		}

		try {
			setLoading(true);
			const res = await addDataset(id.trim(), file, kind);
			setMessage(`Dataset uploaded! Result: ${JSON.stringify(res.result)}`);
			if (onUploaded) {
				onUploaded();
			}
		} catch (err) {
			setError(err.message);
		} finally {
			setLoading(false);
		}
	};

	// ... your JSX return stays the same
	return (
		<div className="mt-10 max-w-xl mx-auto">
			<h2 className="text-2xl font-semibold mb-4 text-dark">Upload Dataset</h2>

			{/* ID + kind row */}
			<div className="flex gap-4 mb-4">
				<input
					type="text"
					placeholder="dataset id"
					className="flex-1 border rounded-xl px-3 py-2"
					value={id}
					onChange={(e) => setId(e.target.value)}
				/>

				<select className="border rounded-xl px-3 py-2" value={kind} onChange={(e) => setKind(e.target.value)}>
					<option value="sections">sections</option>
					<option value="rooms">rooms</option>
				</select>
			</div>

			{/* Drag & drop area */}
			<div
				className={`p-10 border-2 border-dashed rounded-2xl text-center ${
					isDragging ? "border-light-green bg-light/20" : "border-off-white bg-off-white"
				}`}
				onDragOver={handleDragOver}
				onDragLeave={handleDragLeave}
				onDrop={handleDrop}
			>
				<p className="text-light-grey">Drag &amp; Drop your ZIP file here</p>
				<p className="text-sm mt-1 text-dark">or</p>

				<label className="mt-3 inline-block rounded-full bg-dark-green text-white px-4 py-2 cursor-pointer">
					Choose File
					<input type="file" accept=".zip" className="hidden" onChange={handleFileSelect} />
				</label>

				{file && <p className="mt-3 text-dark text-sm">Selected: {file.name}</p>}
			</div>

			{/* Error or success */}
			{error && <p className="mt-3 text-red-500">{error}</p>}
			{message && <p className="mt-3 text-dark-green">{message}</p>}

			{/* Upload button */}
			<button
				onClick={handleManualUpload}
				disabled={loading}
				className="mt-5 w-full rounded-full bg-gradient-to-r from-light-green to-dark-green text-white py-2 font-medium disabled:opacity-50"
			>
				{loading ? "Uploading..." : "Upload Dataset"}
			</button>
		</div>
	);
}
