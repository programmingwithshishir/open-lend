import { Link } from "react-router-dom";

export default function Navbar() {
  return (
    <nav className="bg-gray-900 text-white px-6 py-4 flex items-center justify-between">
      <Link to="/marketplace" className="text-xl font-bold tracking-tight">
        Open<span className="text-indigo-400">Lend</span>
      </Link>
      <div className="flex gap-6 text-sm font-medium">
        <Link to="/marketplace" className="hover:text-indigo-300 transition-colors">Marketplace</Link>
        <Link to="/dashboard"   className="hover:text-indigo-300 transition-colors">Dashboard</Link>
        <Link to="/verify"      className="hover:text-indigo-300 transition-colors">Verify</Link>
      </div>
      {/* TODO: Add login/signup button or user avatar here */}
    </nav>
  );
}
