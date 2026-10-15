import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import Marketplace from "./pages/Marketplace.jsx";
import Negotiation from "./pages/Negotiation.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Verify from "./pages/Verify.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-8">
        <Routes>
          <Route path="/"              element={<Navigate to="/marketplace" replace />} />
          <Route path="/marketplace"   element={<Marketplace />} />
          <Route path="/negotiate/:id" element={<Negotiation />} />
          <Route path="/dashboard"     element={<Dashboard />} />
          <Route path="/verify"        element={<Verify />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
