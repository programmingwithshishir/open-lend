import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Store,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthModal from './AuthModal';
import BlockchainBadge from './BlockchainBadge';
import DemoUserSwitcher from './DemoUserSwitcher';
import { formatCurrency } from '../utils/format';

export default function Navbar() {
  const { user, logout, refreshUser } = useAuth();
  const [showAuth, setShowAuth] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const links = [
    { to: '/marketplace', label: 'Marketplace', icon: Store },
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/verify', label: 'Verify Agreement', icon: ShieldCheck },
  ];

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/');

  return (
    <>
      <nav className="sticky top-0 z-40 bg-slate-950/80 backdrop-blur-xl border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-16 gap-4">
            {/* Logo */}
            <div className="flex items-center gap-6">
              <Link to="/marketplace" className="flex items-center gap-2 group">
                <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center group-hover:bg-indigo-500 transition-colors">
                  <span className="font-bold text-white text-sm">O</span>
                </div>
                <span className="text-sm font-bold tracking-tight text-white">
                  Open<span className="text-indigo-400">Lend</span>
                </span>
              </Link>

              {/* Desktop Nav Links */}
              <div className="hidden md:flex items-center gap-1">
                {links.map(({ to, label, icon: Icon }) => {
                  const active = isActive(to);
                  return (
                    <Link
                      key={to}
                      to={to}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                        active
                          ? 'bg-indigo-600/15 text-indigo-300 border border-indigo-500/30 shadow-xs'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent'
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${active ? 'text-indigo-400' : 'text-slate-400'}`} />
                      {label}
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Right Action Bar */}
            <div className="hidden lg:flex items-center gap-3">
              <BlockchainBadge />
              <DemoUserSwitcher onSwitched={refreshUser} />

              {user ? (
                <div className="flex items-center gap-3 pl-2 border-l border-slate-800">
                  {/* Balance Widget */}
                  <Link
                    to="/dashboard"
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all group"
                    title="Click to view wallet details"
                  >
                    <Wallet className="w-3.5 h-3.5 text-indigo-400 group-hover:scale-110 transition-transform" />
                    <span className="text-xs font-bold text-white font-mono">
                      {formatCurrency(user.balance)}
                    </span>
                  </Link>

                  {/* User Profile */}
                  <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 rounded-full border flex items-center justify-center text-xs font-bold ${
                      user.role === 'LENDER'
                        ? 'bg-amber-600/20 border-amber-500/40 text-amber-300'
                        : 'bg-indigo-600/20 border-indigo-500/40 text-indigo-300'
                    }`}>
                      {user.name?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                    <div className="text-left text-xs leading-tight">
                      <p className="font-semibold text-slate-200">{user.name}</p>
                      <span className={`inline-block px-1.5 py-0.5 mt-0.5 rounded text-[10px] font-semibold tracking-wide uppercase ${
                        user.role === 'LENDER'
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          : 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30'
                      }`}>
                        {user.role}
                      </span>
                    </div>
                    <button
                      onClick={logout}
                      className="text-slate-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-slate-900 transition-colors"
                      title="Sign out"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowAuth(true)}
                  className="btn-primary text-xs px-4 py-2"
                >
                  Sign In
                </button>
              )}
            </div>

            {/* Mobile Actions & Menu Toggle */}
            <div className="flex lg:hidden items-center gap-2">
              <DemoUserSwitcher onSwitched={refreshUser} />
              <button
                onClick={() => setMobileOpen(!mobileOpen)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-200 hover:bg-slate-900"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-800 bg-slate-950/95 backdrop-blur-xl px-4 py-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <BlockchainBadge />
            </div>

            <div className="space-y-1">
              {links.map(({ to, label, icon: Icon }) => {
                const active = isActive(to);
                return (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? 'bg-indigo-600/15 text-indigo-300 border border-indigo-500/30'
                        : 'text-slate-400 hover:bg-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </Link>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-800">
              {user ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between bg-slate-900 p-3 rounded-xl border border-slate-800">
                    <div>
                      <p className="text-sm font-semibold text-slate-200">{user.name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-slate-500">{user.email}</span>
                        <span className={`px-1.5 py-0.2 rounded text-[10px] font-semibold uppercase ${
                          user.role === 'LENDER'
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-indigo-500/15 text-indigo-300'
                        }`}>
                          {user.role}
                        </span>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-indigo-300 font-mono">
                      {formatCurrency(user.balance)}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                    }}
                    className="w-full flex items-center justify-center gap-2 btn-secondary text-xs text-rose-400 py-2.5"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setShowAuth(true);
                    setMobileOpen(false);
                  }}
                  className="btn-primary w-full text-xs py-2.5"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>
        )}
      </nav>

      <AuthModal isOpen={showAuth} onClose={() => setShowAuth(false)} />
    </>
  );
}
