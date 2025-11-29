// src/components/layout/AnalyticsTabs.jsx
import React, { useState } from "react";
import AvgByYearChart from "../components/layout/AvgByYearChart";
import ProfAvgChart from "../components/layout/ProfAvgChart";
import DeptPassFailChart from "../components/layout/DeptPassFailChart";

export default function ChartHolder({ refreshFlag }) {
	const [activeTab, setActiveTab] = useState("avgByYear");

	return (
		<div className="mt-12 max-w-5xl mx-auto bg-light-green rounded-lg">
			<h2 className="text-2xl font-semibold text-dark mb-4">Insights Dashboard</h2>

			{/* Tabs */}
			<div className="inline-flex rounded-full bg-off-white p-1 mb-6">
				<button
					onClick={() => setActiveTab("avgByYear")}
					className={
						"px-4 py-2 text-sm rounded-full " +
						(activeTab === "avgByYear" ? "bg-dark-green text-white" : "text-dark hover:bg-light/20")
					}
				>
					Avg by Year (Line)
				</button>

				<button
					onClick={() => setActiveTab("profAvg")}
					className={
						"px-4 py-2 text-sm rounded-full " +
						(activeTab === "profAvg" ? "bg-dark-green text-white" : "text-dark hover:bg-light/20")
					}
				>
					Prof Average (Bar)
				</button>

				<button
					onClick={() => setActiveTab("deptPassFail")}
					className={
						"px-4 py-2 text-sm rounded-full " +
						(activeTab === "deptPassFail" ? "bg-dark-green text-white" : "text-dark hover:bg-light/20")
					}
				>
					Dept Pass/Fail (Bar)
				</button>
			</div>

			{/* Content */}
			<div className="bg-white rounded-2xl shadow-md border border-off-white p-10">
				{activeTab === "avgByYear" && <AvgByYearChart refreshFlag={refreshFlag} />}
				{activeTab === "profAvg" && <ProfAvgChart refreshFlag={refreshFlag} />}
				{activeTab === "deptPassFail" && <DeptPassFailChart refreshFlag={refreshFlag} />}
			</div>
		</div>
	);
}
