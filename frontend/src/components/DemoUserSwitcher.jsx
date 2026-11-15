import { useState } from 'react';
import { Users, RotateCcw, Check, Sparkles, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { resetDatabase } from '../services/api';

const DEMO_USERS = [
  { name: 'Shishir', email: 'shishir@openlend.com', role: 'LENDER', displayRole: 'Lender', tag: '₹46,000' },
  { name: 'Sumit', email: 'sumit@openlend.com', role: 'BORROWER', displayRole: 'Borrower', tag: '₹10,000' },
  { name: 'Nithin', email: 'nithin@openlend.com', role: 'BORROWER', displayRole: 'Borrower', tag: '₹14,000' },
];

export default function DemoUserSwitcher({ onSwitched }) {
  const { user, login } = useAuth();
  const [resetting, setResetting] = useState(false);
  const [open, setOpen] = useState(false);

  const handleSwitch = async (demo) => {
    try {
      await login(demo.email, 'password123', demo.role);
      setOpen(false);
      onSwitched?.();
    } catch (err) {
      alert(`Could not log in as ${demo.name}: ${err.message}`);
    }
  };

  const handleReset = async () => {
    if (!confirm('Reset database to initial demo state? This will reseed Shishir, Sumit, and Nithin.')) {
      return;
    }
    setResetting(true);
    try {
      await resetDatabase();
      // Auto login as Shishir (Lender)
      await login('shishir@openlend.com', 'password123', 'LENDER');
      window.location.reload();
    } catch (err) {
      alert(`Failed to reset: ${err.message}`);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white transition-all shadow-sm"
        title="Quickly switch demo personas or reset seed data"
      >
        <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
        <span>Demo Personas</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-64 z-40 bg-slate-900/95 border border-slate-800 rounded-2xl shadow-2xl p-2.5 backdrop-blur-xl">
            <div className="px-2.5 py-1.5 mb-1.5 border-b border-slate-800/80">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Switch Active Persona
              </p>
            </div>

            <div className="space-y-1">
              {DEMO_USERS.map((demo) => {
                const isActive = user?.email?.toLowerCase() === demo.email.toLowerCase();
                return (
                  <button
                    key={demo.email}
                    onClick={() => handleSwitch(demo)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-xs transition-colors ${
                      isActive
                        ? 'bg-indigo-600/15 border border-indigo-500/30 text-indigo-200'
                        : 'hover:bg-slate-800/70 text-slate-300'
                    }`}
                  >
                    <div>
                      <p className="font-semibold flex items-center gap-1.5">
                        {demo.name}
                        <span className="text-[10px] font-normal text-slate-500">
                          ({demo.displayRole})
                        </span>
                      </p>
                      <p className="text-[10px] text-slate-400">{demo.email}</p>
                    </div>
                    {isActive ? (
                      <Check className="w-3.5 h-3.5 text-indigo-400" />
                    ) : (
                      <span className="text-[10px] text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
                        Switch
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 pt-2 border-t border-slate-800/80">
              <button
                onClick={handleReset}
                disabled={resetting}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium text-slate-400 hover:text-amber-300 hover:bg-amber-500/10 rounded-lg transition-colors disabled:opacity-50"
              >
                {resetting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>Reset Demo Database</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
