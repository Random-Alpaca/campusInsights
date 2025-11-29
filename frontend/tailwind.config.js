/** @type {import('tailwindcss').Config} */
module.exports = {
	content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
	theme: {
		extend: {
			colors: {
				// From "colors" array
				light: "#5fdade",
				"light-green": "#32bbbf",
				green: "#2aa4a8",
				"dark-green": "#1d7578",
				white: "#ffffff",
				black: "#000000",
				dark: "#292929",
				grey: "#636363",
				"light-grey": "#757575",
				"off-white": "#fafafa",
			},

			fontFamily: {
				instrument: ['"Instrument Sans"', "system-ui", "sans-serif"],
				satoshi: ['"Satoshi"', "system-ui", "sans-serif"],
			},

			// Optional: custom font sizes that mirror your text tokens
		},
	},
	plugins: [],
};
