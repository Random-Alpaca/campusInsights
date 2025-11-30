import potatoChart from "../assets/potatoChart.svg";
export default function Home() {
	return (
		<section className="w-full bg-off-white pt-24 pb-32">
			<div className="max-w-6xl mx-auto px-6 grid md:grid-cols-2 gap-12 items-center">
				<div className="space-y-6">
					<h1 className="font-instrument font-medium text-h1 text-dark leading-tight">
						Unlock Insights
						<br className="hidden md:block" />
						That Drive Success
					</h1>

					<p className="font-satoshi text-text-22 text-light-grey max-w-lg">
						Transform raw data into clear, actionable insights. Seamlessly integrate, visualize, and make decisions with
						confidence.
					</p>

					<div className="flex items-center gap-4 pt-4">
						<button
							className="px-6 py-3 rounded-full text-white font-satoshi text-text-18 font-medium
                     bg-gradient-to-r from-light-green to-dark-green shadow-md hover:opacity-90 transition"
						>
							Start Now below
						</button>

						<button className="font-satoshi text-text-18 text-dark hover:text-dark-green transition"></button>
					</div>
				</div>

				<div className="flex justify-center md:justify-end">
					<div className="w-[90%] h-64 md:h-80 bg-gradient-to-br from-light to-green rounded-2xl shadow-lg flex items-center justify-center">
						<img src={potatoChart} alt="Logo" className="h-64 w-64" />
					</div>
				</div>
			</div>
		</section>
	);
}
