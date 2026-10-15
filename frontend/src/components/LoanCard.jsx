import { Link } from 'react-router-dom';
import {
  IndianRupee,
  Clock,
  Percent,
  ArrowRight,
  MessageSquare,
  ShieldCheck,
  Tag,
  User,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import { formatCurrency, calculateInterest } from '../utils/format';

export default function LoanCard({ loan }) {
  const estInterest = calculateInterest(loan.amount, loan.interestRate, loan.tenureDays);
  const offersCount = loan._count?.negotiations ?? loan.negotiations?.length ?? 0;
  const isFinalized = loan.status === 'FINALIZED';
  const isRepaid = loan.status === 'REPAID';

  return (
    <div className="card card-hover flex flex-col justify-between group relative overflow-hidden border border-slate-800/80 bg-slate-900/50">
      {/* Top Accent line if finalized or negotiating */}
      {isFinalized && (
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-indigo-500 to-purple-500" />
      )}
      {isRepaid && (
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-teal-400 to-emerald-500" />
      )}

      <div>
        {/* Borrower & Status Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700/80 flex items-center justify-center text-xs font-bold text-slate-300 shrink-0">
              {loan.borrower?.name?.charAt(0)?.toUpperCase() || 'B'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">
                {loan.borrower?.name || 'Anonymous Borrower'}
              </p>
              <p className="text-[11px] text-slate-500 font-mono">
                #{loan.id.slice(0, 8)}
              </p>
            </div>
          </div>
          <StatusBadge status={loan.status} size="sm" />
        </div>

        {/* Purpose / Category Tag */}
        {loan.purpose ? (
          <div className="mb-4 flex items-center gap-1.5 text-xs text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-lg">
            <Tag className="w-3 h-3 shrink-0 text-indigo-400" />
            <span className="truncate">{loan.purpose}</span>
          </div>
        ) : (
          <div className="mb-4 flex items-center gap-1.5 text-xs text-slate-400 bg-slate-800/50 border border-slate-700/40 px-2.5 py-1 rounded-lg">
            <Tag className="w-3 h-3 shrink-0 text-slate-500" />
            <span className="truncate">General Microloan</span>
          </div>
        )}

        {/* Principal Amount */}
        <div className="mb-5 pb-4 border-b border-slate-800/80">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Principal Requested
          </span>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-extrabold text-white font-mono tracking-tight">
              {formatCurrency(loan.amount)}
            </span>
          </div>
        </div>

        {/* Loan Financial Specs Grid */}
        <div className="grid grid-cols-3 gap-2.5 mb-5 p-3 rounded-xl bg-slate-950/50 border border-slate-800/60">
          <div>
            <div className="flex items-center gap-1 text-slate-400 text-[11px] mb-1">
              <Percent className="w-3 h-3 text-indigo-400" />
              <span>Rate</span>
            </div>
            <p className="text-sm font-bold text-slate-200 font-mono">
              {loan.interestRate}%
            </p>
          </div>

          <div>
            <div className="flex items-center gap-1 text-slate-400 text-[11px] mb-1">
              <Clock className="w-3 h-3 text-indigo-400" />
              <span>Tenure</span>
            </div>
            <p className="text-sm font-bold text-slate-200 font-mono">
              {loan.tenureDays}d
            </p>
          </div>

          <div>
            <div className="flex items-center gap-1 text-slate-400 text-[11px] mb-1">
              <IndianRupee className="w-3 h-3 text-emerald-400" />
              <span>Est. Return</span>
            </div>
            <p className="text-sm font-bold text-emerald-400 font-mono">
              +₹{Math.round(estInterest)}
            </p>
          </div>
        </div>
      </div>

      {/* Card Footer: Offers count + Action button */}
      <div>
        <div className="flex items-center justify-between text-xs text-slate-400 mb-3 px-0.5">
          <div className="flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
            <span>
              {offersCount === 0
                ? 'No offers yet'
                : `${offersCount} counter-offer${offersCount === 1 ? '' : 's'}`}
            </span>
          </div>
          {loan.onChainLoanId && (
            <span className="flex items-center gap-1 text-[11px] font-mono text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded">
              <ShieldCheck className="w-3 h-3" />
              Anchor #{loan.onChainLoanId}
            </span>
          )}
        </div>

        <Link
          to={`/negotiate/${loan.id}`}
          className="btn-primary w-full text-xs font-semibold flex items-center justify-center gap-1.5 py-2.5 group-hover:bg-indigo-500 shadow-sm"
        >
          <span>{isFinalized ? 'View Anchored Agreement' : 'Review & Negotiate'}</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>
    </div>
  );
}
