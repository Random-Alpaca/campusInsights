// src/components/Navbar.tsx
import logo from "../../assets/logo.svg";
// src/components/Navbar.tsx
export default function Navbar() {
	return (
		<nav className="w-full bg-white py-4 px-6 flex items-center justify-between">
			{/* Left: Logo + Brand */}
			<div className="flex items-center gap-3">
				<img src={logo} alt="Logo" className="h-8 w-8 object-contain" />
				<span className="text-xl font-medium text-black">potatoInsight</span>
			</div>
		</nav>
	);
}
