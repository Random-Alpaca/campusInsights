// import { useState } from 'react'
// import reactLogo from './assets/react.svg'
// import viteLogo from '/vite.svg'
import Navbar from "./components/layout/Navbar";
import Home from "./pages/Home";
import { Route, Routes } from "react-router-dom";
import DatasetUploader from "./components/layout/DatasetUploader";
import DatasetSection from "./pages/DatasetSection";
import React, { useState } from "react";
import DatasetRemover from "./components/layout/DatasetRemover";
import ChartHolder from "./pages/ChartHolder";
function App() {
	const [refreshFlag, setRefreshFlag] = useState(0);

	const handleChange = () => {
		// bump flag → triggers re-fetch in DatasetList
		setRefreshFlag((prev) => prev + 1);
	};
	return (
		<div className="min-h-screen bg-white">
			<Navbar />
			<Routes>
				{/* Home page renders full width */}
				<Route path="/" element={<Home />} />
			</Routes>
			<DatasetUploader onUploaded={handleChange} />
			<DatasetRemover refreshFlag={refreshFlag} onRemoved={handleChange} />
			<DatasetSection refreshFlag={refreshFlag} />
			<ChartHolder refreshFlag={refreshFlag} />
		</div>
	);
}

export default App;
