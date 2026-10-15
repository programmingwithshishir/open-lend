import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import Marketplace from './pages/Marketplace';
import Negotiation from './pages/Negotiation';
import Dashboard from './pages/Dashboard';
import Verify from './pages/Verify';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col relative selection:bg-indigo-500/30 selection:text-indigo-200">
          {/* Subtle ambient lighting */}
          <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[400px] bg-indigo-600/[0.07] blur-[120px] rounded-full pointer-events-none -z-10" />

          <Navbar />

          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
            <Routes>
              <Route path="/" element={<Navigate to="/marketplace" replace />} />
              <Route path="/marketplace" element={<Marketplace />} />
              <Route path="/negotiate/:id" element={<Negotiation />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/verify" element={<Verify />} />
            </Routes>
          </main>

          <footer className="border-t border-slate-900 bg-slate-950/80 py-8 mt-12 text-xs text-slate-500">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-300">OpenLend</span>
                <span>•</span>
                <span>P2P Microloans &amp; EVM Blockchain Notary Protocol</span>
              </div>
              <div className="flex items-center gap-4 text-slate-400">
                <Link to="/marketplace" className="hover:text-white transition-colors">
                  Marketplace
                </Link>
                <Link to="/dashboard" className="hover:text-white transition-colors">
                  Dashboard
                </Link>
                <Link to="/verify" className="hover:text-white transition-colors">
                  Verify PDF
                </Link>
              </div>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
