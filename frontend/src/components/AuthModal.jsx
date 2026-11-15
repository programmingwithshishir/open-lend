import { useState, useEffect } from 'react';
import { X, LogIn, UserPlus, Sparkles, Loader2, ArrowRight, ShieldCheck, UserCheck, Briefcase } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_PRESETS = [
  { name: 'Shishir', email: 'shishir@openlend.com', role: 'LENDER', displayRole: 'Lender (₹46k)' },
  { name: 'Sumit', email: 'sumit@openlend.com', role: 'BORROWER', displayRole: 'Borrower (₹10k)' },
  { name: 'Nithin', email: 'nithin@openlend.com', role: 'BORROWER', displayRole: 'Borrower (₹14k)' },
];

export default function AuthModal({ isOpen, onClose, initialRole = 'BORROWER' }) {
  const [mode, setMode] = useState('login');
  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [form, setForm] = useState({ name: '', email: '', password: 'password123' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, register } = useAuth();

  useEffect(() => {
    if (initialRole) {
      setSelectedRole(initialRole);
    }
  }, [initialRole, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password, selectedRole);
      } else {
        await register({ ...form, role: selectedRole });
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSelect = async (demo) => {
    setError('');
    setSelectedRole(demo.role);
    setLoading(true);
    try {
      await login(demo.email, 'password123', demo.role);
      onClose();
    } catch (err) {
      setError(err.message || 'Demo sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-md" onClick={onClose} />
      <div className="relative bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 w-full max-w-md shadow-2xl overflow-hidden">
        {/* Top ambient highlight */}
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500" />

        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Quick Demo Logins Banner */}
        <div className="mb-5 p-3.5 rounded-2xl bg-indigo-950/30 border border-indigo-500/20">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>1-Click Demo Personas</span>
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {DEMO_PRESETS.map((demo) => (
              <button
                type="button"
                key={demo.email}
                onClick={() => handleDemoSelect(demo)}
                disabled={loading}
                className="p-2 rounded-xl bg-slate-900/90 border border-indigo-500/30 hover:border-indigo-400 text-left transition-all group"
              >
                <p className="text-xs font-bold text-white group-hover:text-indigo-300">
                  {demo.name}
                </p>
                <p className="text-[10px] text-slate-400 leading-tight mt-0.5">
                  {demo.displayRole}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Tabs: Sign In / Register */}
        <div className="flex gap-2 p-1 bg-slate-950 rounded-xl mb-4 border border-slate-800">
          <button
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${
              mode === 'login'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LogIn className="w-3.5 h-3.5 inline mr-1.5" /> Sign In
          </button>
          <button
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${
              mode === 'register'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5 inline mr-1.5" /> Register
          </button>
        </div>

        {/* Role Selection (Crucial for Role-Based Login & Access) */}
        <div className="mb-4">
          <label className="label mb-1.5 flex items-center justify-between">
            <span>Select Your Role</span>
            <span className="text-[10px] text-slate-500 font-normal">
              {mode === 'login' ? 'Enforces role authentication' : 'Account permissions'}
            </span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedRole('BORROWER');
                setError('');
              }}
              className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                selectedRole === 'BORROWER'
                  ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200 shadow-sm'
                  : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <UserCheck className={`w-4 h-4 ${selectedRole === 'BORROWER' ? 'text-indigo-400' : 'text-slate-500'}`} />
              <div>
                <p className="text-xs font-bold leading-tight">Borrower</p>
                <p className="text-[10px] text-slate-500 leading-tight">Request microloans</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedRole('LENDER');
                setError('');
              }}
              className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                selectedRole === 'LENDER'
                  ? 'bg-amber-600/20 border-amber-500 text-amber-200 shadow-sm'
                  : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <Briefcase className={`w-4 h-4 ${selectedRole === 'LENDER' ? 'text-amber-400' : 'text-slate-500'}`} />
              <div>
                <p className="text-xs font-bold leading-tight">Lender</p>
                <p className="text-[10px] text-slate-500 leading-tight">Fund loans &amp; earn</p>
              </div>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="label">Full Name</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Alex Morgan"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
          )}

          <div>
            <label className="label">Email Address</label>
            <input
              type="email"
              className="input font-mono text-xs"
              placeholder={selectedRole === 'LENDER' ? 'shishir@openlend.com' : 'sumit@openlend.com'}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="label">Password</label>
            <input
              type="password"
              className="input"
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-2.5 text-xs font-semibold flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Processing…
              </>
            ) : (
              <>
                <span>
                  {mode === 'login'
                    ? `Sign In as ${selectedRole === 'LENDER' ? 'Lender' : 'Borrower'}`
                    : `Create ${selectedRole === 'LENDER' ? 'Lender' : 'Borrower'} Account`}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
