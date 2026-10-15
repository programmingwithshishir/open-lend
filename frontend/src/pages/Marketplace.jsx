import { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  TrendingUp,
  SlidersHorizontal,
  Sparkles,
  ShieldCheck,
  Coins,
  Activity,
  Filter,
} from 'lucide-react';
import LoanCard from '../components/LoanCard';
import CreateLoanModal from '../components/CreateLoanModal';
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
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL_ACTIVE'); // 'ALL_ACTIVE' | 'OPEN' | 'NEGOTIATING' | 'FINALIZED' | 'ALL'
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
        // Status filter
        if (statusFilter === 'ALL_ACTIVE') {
          if (l.status !== 'OPEN' && l.status !== 'NEGOTIATING') return false;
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
    <div className="space-y-8">
      {/* Hero Banner */}
      <div className="relative rounded-3xl p-6 sm:p-10 overflow-hidden bg-gradient-to-br from-indigo-950/60 via-slate-900 to-slate-950 border border-indigo-500/20 shadow-2xl">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider text-indigo-300 bg-indigo-500/15 border border-indigo-500/30 mb-4">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            Zero-Collateral College Microloans
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
            Peer-to-Peer Microloans with <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">On-Chain Notary</span>
          </h1>
          <p className="text-sm text-slate-300 mt-3 leading-relaxed">
            Borrowers post custom loan requests. Lenders counter-offer directly.
            Agreed terms generate a tamper-proof PDF permanently stamped on the EVM blockchain.
          </p>

          <div className="flex flex-wrap items-center gap-3 mt-6">
            <button
              onClick={() => setShowCreate(true)}
              className="btn-primary text-xs sm:text-sm px-5 py-3 flex items-center gap-2 shadow-indigo-600/30"
            >
              <Plus className="w-4 h-4" />
              Request a Microloan
            </button>
            <a
              href="#market-browse"
              className="btn-secondary text-xs sm:text-sm px-5 py-3"
            >
              Explore Loan Offers
            </a>
          </div>
        </div>
      </div>

      {/* Live Market Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          icon={Coins}
          label="Marketplace Volume"
          value={formatCurrency(stats.totalVolume)}
          color="indigo"
          sub="All historical requests"
        />
        <StatsCard
          icon={Activity}
          label="Active Loan Requests"
          value={stats.activeCount}
          color="emerald"
          sub="Open or negotiating"
        />
        <StatsCard
          icon={TrendingUp}
          label="Average APR"
          value={`${stats.avgApr}%`}
          color="amber"
          sub="Fair college benchmark"
        />
        <StatsCard
          icon={ShieldCheck}
          label="Anchored On-Chain"
          value={stats.finalizedCount}
          color="sky"
          sub="Permanent EVM notary"
        />
      </div>

      {/* Filter and Search Bar */}
      <div id="market-browse" className="card p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Status Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-950/80 rounded-2xl border border-slate-800">
            {[
              { id: 'ALL_ACTIVE', label: 'Active Loans' },
              { id: 'OPEN', label: 'Open' },
              { id: 'NEGOTIATING', label: 'Negotiating' },
              { id: 'FINALIZED', label: 'Anchored & Finalized' },
              { id: 'ALL', label: 'All' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  statusFilter === tab.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search & Sort Controls */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                placeholder="Search borrower, ID, purpose…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input pl-10 py-2 text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="input py-2 text-xs w-auto bg-slate-900 border-slate-800"
              >
                <option value="newest">Newest First</option>
                <option value="amount_desc">Amount: High to Low</option>
                <option value="amount_asc">Amount: Low to High</option>
                <option value="rate_asc">Lowest APR %</option>
              </select>
            </div>
          </div>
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
              : 'Post a new loan request to kick off peer-to-peer negotiations!'
          }
          action={
            <button
              onClick={() => setShowCreate(true)}
              className="btn-primary text-xs px-4 py-2.5 flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Create Loan Request
            </button>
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
    </div>
  );
}
