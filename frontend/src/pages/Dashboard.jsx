import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  ShieldCheck,
  Download,
  CheckCircle2,
  ExternalLink,
  Tag,
  Loader2,
  Clock,
  Layers,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getUserById, updateBalance, getAgreementDownloadUrl } from '../services/api';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';
import StatsCard from '../components/StatsCard';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import RepayModal from '../components/RepayModal';

const PRESET_TOPUPS = [1000, 5000, 10000];

export default function Dashboard() {
  const { user, refreshUser } = useAuth();
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('borrowed'); // 'borrowed' | 'funded' | 'negotiations'

  // Balance Form State
  const [balanceForm, setBalanceForm] = useState({ amount: '', action: 'deposit' });
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [balanceMsg, setBalanceMsg] = useState('');

  // Repayment Modal
  const [repayLoanTarget, setRepayLoanTarget] = useState(null);

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    loadUser();
  }, [user?.id]);

  const loadUser = async () => {
    try {
      setLoading(true);
      const data = await getUserById(user.id);
      setUserData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleBalance = async (e) => {
    e.preventDefault();
    if (!balanceForm.amount || parseFloat(balanceForm.amount) <= 0) return;
    setBalanceLoading(true);
    setBalanceMsg('');

    try {
      const res = await updateBalance(
        user.id,
        parseFloat(balanceForm.amount),
        balanceForm.action
      );
      setBalanceMsg(`Wallet updated: ${formatCurrency(res.balance)}`);
      setBalanceForm({ ...balanceForm, amount: '' });
      await refreshUser();
      await loadUser();
    } catch (err) {
      setBalanceMsg(err.message || 'Balance update failed');
    } finally {
      setBalanceLoading(false);
    }
  };

  if (!user) {
    return (
      <EmptyState
        icon={Wallet}
        title="Sign in to access your dashboard"
        description="View your peer-to-peer loan portfolio, in-app wallet balance, and cryptographic contracts."
        action={
          <Link to="/marketplace" className="btn-primary text-xs">
            Return to Marketplace
          </Link>
        }
      />
    );
  }

  const borrowedLoans = userData?.requestedLoans || [];
  const fundedLoans = userData?.fundedLoans || [];
  const userNegotiations = userData?.negotiations || [];
  const currentBalance = userData?.balance ?? user.balance;

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Top Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Financial Dashboard
            </h1>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              {user.role}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Welcome back, <span className="text-white font-semibold">{user.name}</span> ({user.email})
          </p>
        </div>

        <button
          onClick={loadUser}
          className="btn-secondary text-xs px-3.5 py-2 flex items-center gap-2 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          icon={Wallet}
          label="In-App Wallet"
          value={formatCurrency(currentBalance)}
          color="indigo"
          sub="Available for funding / loans"
        />
        <StatsCard
          icon={TrendingDown}
          label="Loans Borrowed"
          value={borrowedLoans.length}
          color="emerald"
          sub={`${borrowedLoans.filter((l) => l.status === 'FINALIZED').length} active`}
        />
        <StatsCard
          icon={TrendingUp}
          label="Loans Funded"
          value={fundedLoans.length}
          color="amber"
          sub="As verified peer lender"
        />
        <StatsCard
          icon={Layers}
          label="Counter-Offers"
          value={userNegotiations.length}
          color="sky"
          sub="Submitted bids"
        />
      </div>

      {/* Wallet Management Section */}
      <div className="card p-6 sm:p-7 bg-gradient-to-br from-slate-900/90 via-slate-900 to-slate-950 border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                <Wallet className="w-4 h-4" />
              </span>
              <h2 className="text-lg font-bold text-white">Manage In-App Wallet</h2>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-md">
              Top up dummy ₹ balance to fund loans, or withdraw earnings. No real crypto or banking required.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleBalance} className="flex flex-wrap items-end gap-3 flex-1 max-w-lg">
            <div className="flex-1 min-w-[140px]">
              <div className="flex items-center justify-between mb-1.5">
                <label className="label mb-0">Amount (₹)</label>
                <div className="flex gap-1">
                  {PRESET_TOPUPS.map((amt) => (
                    <button
                      type="button"
                      key={amt}
                      onClick={() => setBalanceForm({ ...balanceForm, amount: String(amt) })}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 hover:text-indigo-300 font-mono"
                    >
                      +{amt / 1000}k
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                className="input py-2 text-xs font-mono"
                placeholder="1000"
                min="1"
                value={balanceForm.amount}
                onChange={(e) => setBalanceForm({ ...balanceForm, amount: e.target.value })}
                required
              />
            </div>

            <div className="w-28">
              <label className="label">Action</label>
              <select
                className="input py-2 text-xs bg-slate-900"
                value={balanceForm.action}
                onChange={(e) => setBalanceForm({ ...balanceForm, action: e.target.value })}
              >
                <option value="deposit">Deposit</option>
                <option value="withdraw">Withdraw</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={balanceLoading}
              className="btn-primary text-xs py-2 px-4 h-[38px] flex items-center gap-1.5"
            >
              {balanceLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : balanceForm.action === 'deposit' ? (
                <ArrowDownLeft className="w-3.5 h-3.5" />
              ) : (
                <ArrowUpRight className="w-3.5 h-3.5" />
              )}
              <span>{balanceLoading ? 'Updating…' : 'Execute'}</span>
            </button>
          </form>
        </div>

        {balanceMsg && (
          <p className="text-xs text-indigo-400 mt-3 pt-3 border-t border-slate-800/80 font-medium">
            {balanceMsg}
          </p>
        )}
      </div>

      {/* Tabs for Portfolio Sections */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
          {[
            { id: 'borrowed', label: 'My Loan Requests', count: borrowedLoans.length },
            { id: 'funded', label: 'Loans I Funded', count: fundedLoans.length },
            { id: 'negotiations', label: 'My Submitted Offers', count: userNegotiations.length },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeTab === tab.id
                  ? 'bg-indigo-600/15 text-indigo-300 border border-indigo-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              <span className="text-[10px] font-mono bg-slate-800 px-1.5 py-0.5 rounded-full">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Tab 1: Borrowed Loans */}
        {activeTab === 'borrowed' && (
          <div>
            {borrowedLoans.length === 0 ? (
              <EmptyState
                icon={TrendingDown}
                title="No loan requests created yet"
                description="Need funding for tuition, kit, or college supplies? Post your first request."
                action={
                  <Link to="/marketplace" className="btn-primary text-xs">
                    Create Loan Request
                  </Link>
                }
              />
            ) : (
              <div className="card p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider">
                        <th className="py-3 px-4">Loan ID</th>
                        <th className="py-3 px-4">Purpose / Amount</th>
                        <th className="py-3 px-4">Terms</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Offers</th>
                        <th className="py-3 px-4">Anchor</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-medium">
                      {borrowedLoans.map((loan) => (
                        <tr key={loan.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3.5 px-4 font-mono text-slate-400">
                            #{loan.id.slice(0, 8)}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-white text-sm">
                              {formatCurrency(loan.amount)}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate max-w-xs">
                              {loan.purpose || 'General Microloan'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 font-mono">
                            <span className="text-indigo-400">{loan.interestRate}%</span> / {loan.tenureDays}d
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={loan.status} size="sm" />
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-300">
                            {loan.negotiations?.length || 0} offers
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px]">
                            {loan.onChainLoanId ? (
                              <span className="text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                                #{loan.onChainLoanId}
                              </span>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-2">
                            <Link
                              to={`/negotiate/${loan.id}`}
                              className="btn-secondary text-[11px] px-2.5 py-1"
                            >
                              Manage
                            </Link>

                            {loan.status === 'FINALIZED' && (
                              <>
                                <a
                                  href={getAgreementDownloadUrl(loan.id)}
                                  download
                                  className="btn-ghost text-[11px] p-1.5 text-indigo-400 hover:text-indigo-300"
                                  title="Download Agreement PDF"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </a>
                                <button
                                  onClick={() => setRepayLoanTarget(loan)}
                                  className="btn-success text-[11px] px-2.5 py-1"
                                >
                                  Repay
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Funded Loans */}
        {activeTab === 'funded' && (
          <div>
            {fundedLoans.length === 0 ? (
              <EmptyState
                icon={TrendingUp}
                title="No funded loans yet"
                description="Explore the marketplace to review loan requests and fund peer students."
                action={
                  <Link to="/marketplace" className="btn-primary text-xs">
                    Browse Marketplace
                  </Link>
                }
              />
            ) : (
              <div className="card p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider">
                        <th className="py-3 px-4">Loan ID</th>
                        <th className="py-3 px-4">Borrower</th>
                        <th className="py-3 px-4">Principal Amount</th>
                        <th className="py-3 px-4">Agreed Terms</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Anchor</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-medium">
                      {fundedLoans.map((loan) => (
                        <tr key={loan.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3.5 px-4 font-mono text-slate-400">
                            #{loan.id.slice(0, 8)}
                          </td>
                          <td className="py-3.5 px-4 text-white font-semibold">
                            {loan.borrower?.name || 'Borrower'}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-white text-sm font-mono">
                            {formatCurrency(loan.amount)}
                          </td>
                          <td className="py-3.5 px-4 font-mono">
                            <span className="text-indigo-400">{loan.interestRate}%</span> / {loan.tenureDays}d
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={loan.status} size="sm" />
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px]">
                            {loan.onChainLoanId ? (
                              <span className="text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                                #{loan.onChainLoanId}
                              </span>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-2">
                            <Link
                              to={`/negotiate/${loan.id}`}
                              className="btn-secondary text-[11px] px-2.5 py-1"
                            >
                              Details
                            </Link>
                            <a
                              href={getAgreementDownloadUrl(loan.id)}
                              download
                              className="btn-ghost text-[11px] p-1.5 text-indigo-400 hover:text-indigo-300 inline-flex items-center"
                              title="Download Agreement PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            <Link
                              to={`/verify?loanId=${loan.onChainLoanId}`}
                              className="btn-ghost text-[11px] p-1.5 text-emerald-400 hover:text-emerald-300 inline-flex items-center"
                              title="Verify on Blockchain"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: My Submitted Offers */}
        {activeTab === 'negotiations' && (
          <div>
            {userNegotiations.length === 0 ? (
              <EmptyState
                icon={Layers}
                title="No counter-offers submitted"
                description="Make offers on open loan requests from the marketplace to start earning interest."
                action={
                  <Link to="/marketplace" className="btn-primary text-xs">
                    Find Loans to Fund
                  </Link>
                }
              />
            ) : (
              <div className="card p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider">
                        <th className="py-3 px-4">Offer ID</th>
                        <th className="py-3 px-4">Target Loan</th>
                        <th className="py-3 px-4">Borrower</th>
                        <th className="py-3 px-4">Your Proposal</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-medium">
                      {userNegotiations.map((neg) => (
                        <tr key={neg.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3.5 px-4 font-mono text-slate-400">
                            #{neg.id.slice(0, 8)}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-white">
                            #{neg.loanRequestId?.slice(0, 8)} ({formatCurrency(neg.loanRequest?.amount || 0)})
                          </td>
                          <td className="py-3.5 px-4 text-slate-300">
                            {neg.loanRequest?.borrower?.name || 'Borrower'}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-indigo-400">
                            {neg.proposedInterestRate}% APR / {neg.proposedTenureDays} days
                          </td>
                          <td className="py-3.5 px-4">
                            {neg.isAcceptedByBorrower ? (
                              <span className="badge bg-emerald-500/15 text-emerald-300 border-emerald-500/30">
                                Accepted
                              </span>
                            ) : (
                              <span className="badge bg-slate-800 text-slate-400 border-slate-700">
                                Pending
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <Link
                              to={`/negotiate/${neg.loanRequestId}`}
                              className="btn-secondary text-[11px] px-2.5 py-1"
                            >
                              View Deal
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Repay Modal for Dashboard */}
      {repayLoanTarget && (
        <RepayModal
          isOpen={Boolean(repayLoanTarget)}
          onClose={() => setRepayLoanTarget(null)}
          loan={repayLoanTarget}
          user={user}
          onRepaid={async () => {
            await refreshUser();
            await loadUser();
          }}
        />
      )}
    </div>
  );
}
