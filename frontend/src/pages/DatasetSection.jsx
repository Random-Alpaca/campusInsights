// src/components/layout/DatasetSection.jsx
import React from "react";
import DisplayDataset from "../components/layout/DisplayDataset";

export default function DatasetSection({ refreshFlag }) {
	return (
		<div className="max-w-3xl mx-auto mt-8">
			<DisplayDataset refreshFlag={refreshFlag} />
		</div>
	);
}
