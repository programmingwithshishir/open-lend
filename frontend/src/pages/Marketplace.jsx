import { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  TrendingUp,
  ShieldCheck,
  Coins,
  Activity,
} from 'lucide-react';
import LoanCard from '../components/LoanCard';
import CreateLoanModal from '../components/CreateLoanModal';
import AuthModal from '../components/AuthModal';
import EmptyState from '../components/EmptyState';
import StatsCard from '../components/StatsCard';
import { useAuth } from '../context/AuthContext';
import { fetchLoans } from '../services/api';
import { formatCurrency } from '../utils/format';

export default function Marketplace() {
  const { user } = useAuth();
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL_ACTIVE'); // 'ALL_ACTIVE' | 'OPEN' | 'NEGOTIATING' | 'FINALIZED' | 'MY_LOANS' | 'FUNDABLE' | 'ALL'
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'amount_desc' | 'amount_asc' | 'rate_asc'

  const loadLoans = async () => {
    try {
      setLoading(true);
      // Fetch all loans so the user can filter across all stages
      const data = await fetchLoans('ALL');
      setLoans(data || []);
    } catch (err) {
      console.error('Failed to fetch loans:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLoans();
  }, []);

  // Compute live market stats
  const stats = useMemo(() => {
    const totalVolume = loans.reduce((acc, l) => acc + (l.amount || 0), 0);
    const activeCount = loans.filter(
      (l) => l.status === 'OPEN' || l.status === 'NEGOTIATING'
    ).length;
    const finalizedCount = loans.filter(
      (l) => l.status === 'FINALIZED' || l.status === 'REPAID'
    ).length;
    const avgApr =
      loans.length > 0
        ? (loans.reduce((acc, l) => acc + (l.interestRate || 0), 0) / loans.length).toFixed(1)
        : '0';

    return { totalVolume, activeCount, finalizedCount, avgApr };
  }, [loans]);

  // Filter & sort logic
  const filteredAndSortedLoans = useMemo(() => {
    return loans
      .filter((l) => {
        // Status & role filter
        if (statusFilter === 'ALL_ACTIVE') {
          if (l.status !== 'OPEN' && l.status !== 'NEGOTIATING') return false;
        } else if (statusFilter === 'MY_LOANS') {
          if (l.borrowerId !== user?.id) return false;
        } else if (statusFilter === 'FUNDABLE') {
          if (l.status !== 'OPEN' && l.status !== 'NEGOTIATING') return false;
          if (l.amount > (user?.balance || 0)) return false;
        } else if (statusFilter !== 'ALL') {
          if (l.status !== statusFilter) return false;
        }

        // Search query
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          l.borrower?.name?.toLowerCase().includes(q) ||
          l.id.toLowerCase().includes(q) ||
          (l.purpose && l.purpose.toLowerCase().includes(q)) ||
          String(l.amount).includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return new Date(b.createdAt) - new Date(a.createdAt);
        }
        if (sortBy === 'score_desc') {
          return (b.borrower?.creditScore?.score || 0) - (a.borrower?.creditScore?.score || 0);
        }
        if (sortBy === 'amount_desc') {
          return b.amount - a.amount;
        }
        if (sortBy === 'amount_asc') {
          return a.amount - b.amount;
        }
        if (sortBy === 'rate_asc') {
          return a.interestRate - b.interestRate;
        }
        return 0;
      });
  }, [loans, statusFilter, search, sortBy]);

  return (
    <div className="space-y-6">
      {/* Slim Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Marketplace</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {user?.role === 'LENDER'
              ? 'Browse open loan requests and submit custom counter-offers'
              : 'Browse active microloans or request zero-collateral funding'}
          </p>
        </div>

        {user?.role === 'LENDER' ? (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-xs px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 font-semibold flex items-center gap-1.5 shadow-sm">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              Lender Mode · Propose Offers
            </span>
          </div>
        ) : user?.role === 'BORROWER' ? (
          <button
            onClick={() => setShowCreate(true)}
            className="btn-primary text-xs px-4 py-2 flex items-center gap-2 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            New Request
          </button>
        ) : (
          <button
            onClick={() => setShowAuthModal(true)}
            className="btn-primary text-xs px-4 py-2 flex items-center gap-2 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            New Request
          </button>
        )}
      </div>

      {/* Compact Market Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatsCard
          icon={Coins}
          label="Volume"
          value={formatCurrency(stats.totalVolume)}
          color="indigo"
        />
        <StatsCard
          icon={Activity}
          label="Active"
          value={stats.activeCount}
          color="emerald"
        />
        <StatsCard
          icon={TrendingUp}
          label="Avg APR"
          value={`${stats.avgApr}%`}
          color="amber"
        />
        <StatsCard
          icon={ShieldCheck}
          label="On-Chain"
          value={stats.finalizedCount}
          color="sky"
        />
      </div>

      {/* Filter and Search Bar */}
      <div id="market-browse" className="flex flex-col md:flex-row md:items-center gap-3">
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900/60 rounded-xl border border-slate-800/80 flex-1">
          {[
            { id: 'ALL_ACTIVE', label: 'Active' },
            { id: 'OPEN', label: 'Open' },
            { id: 'NEGOTIATING', label: 'Negotiating' },
            { id: 'FINALIZED', label: 'Finalized' },
            ...(user?.role === 'BORROWER' ? [{ id: 'MY_LOANS', label: 'My Requests' }] : []),
            ...(user?.role === 'LENDER' ? [{ id: 'FUNDABLE', label: 'Within My Balance' }] : []),
            { id: 'ALL', label: 'All' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                statusFilter === tab.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search & Sort */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input
              type="text"
              placeholder="Search…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-9 py-2 text-xs w-48"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="input py-2 text-xs w-auto bg-slate-900 border-slate-800"
          >
            <option value="newest">Newest</option>
            <option value="score_desc">Highest Credit Score</option>
            <option value="amount_desc">Amount ↓</option>
            <option value="amount_asc">Amount ↑</option>
            <option value="rate_asc">Lowest APR</option>
          </select>
        </div>
      </div>

      {/* Loans Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="card animate-pulse space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-1/2 h-5 bg-slate-800 rounded-lg" />
                <div className="w-16 h-5 bg-slate-800 rounded-full" />
              </div>
              <div className="w-3/4 h-8 bg-slate-800 rounded-xl" />
              <div className="h-16 bg-slate-950/60 rounded-xl" />
              <div className="h-10 bg-slate-800 rounded-xl" />
            </div>
          ))}
        </div>
      ) : filteredAndSortedLoans.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title={search ? 'No matching loan requests found' : 'No loans in this category'}
          description={
            search
              ? 'Try adjusting your search criteria or clearing filters.'
              : user?.role === 'LENDER'
              ? 'No requests matching your filters currently. Check other tabs or refresh.'
              : 'Post a new loan request to kick off peer-to-peer negotiations!'
          }
          action={
            user?.role === 'BORROWER' ? (
              <button
                onClick={() => setShowCreate(true)}
                className="btn-primary text-xs px-4 py-2.5 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> Create Loan Request
              </button>
            ) : user?.role === 'LENDER' ? (
              <button
                onClick={() => setStatusFilter('ALL')}
                className="btn-secondary text-xs px-4 py-2.5"
              >
                Show All Loans
              </button>
            ) : (
              <button
                onClick={() => setShowAuthModal(true)}
                className="btn-primary text-xs px-4 py-2.5 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> Sign In to Request Loan
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredAndSortedLoans.map((loan) => (
            <LoanCard key={loan.id} loan={loan} />
          ))}
        </div>
      )}

      {/* Create Loan Modal */}
      <CreateLoanModal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={loadLoans}
      />

      {/* Auth Modal for Visitors attempting actions */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        initialRole="BORROWER"
      />
    </div>
  );
}
