import { Link } from 'react-router-dom';
import {
  IndianRupee,
  Clock,
  Percent,
  ArrowRight,
  MessageSquare,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import CreditScoreBadge from './CreditScoreBadge';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, calculateInterest } from '../utils/format';

export default function LoanCard({ loan }) {
  const { user } = useAuth();
  const estInterest = calculateInterest(loan.amount, loan.interestRate, loan.tenureDays);
  const offersCount = loan._count?.negotiations ?? loan.negotiations?.length ?? 0;
  const isFinalized = loan.status === 'FINALIZED';
  const isRepaid = loan.status === 'REPAID';
  const isMyLoan = user?.id === loan.borrowerId;
  const isMyFundedLoan = user?.id === loan.lenderId;

  // Determine role-based action button label
  const getButtonLabel = () => {
    if (isFinalized || isRepaid) {
      if (isMyLoan) return 'View Agreement / Repay';
      if (isMyFundedLoan) return 'View Funded Deal';
      return 'View Agreement';
    }
    if (user?.role === 'BORROWER') {
      if (isMyLoan) return offersCount > 0 ? `Manage Offers (${offersCount})` : 'Manage Loan';
      return 'View Loan Details';
    }
    if (user?.role === 'LENDER') {
      return 'Review & Propose Offer';
    }
    return 'Review & Negotiate';
  };

  return (
    <div className="bg-slate-900/50 border border-slate-800/80 rounded-xl p-4 flex flex-col gap-4 group hover:border-slate-700 transition-colors relative overflow-hidden">
      {/* Status accent line */}
      {isFinalized && (
        <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-indigo-500 to-purple-500" />
      )}
      {isRepaid && (
        <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-teal-400 to-emerald-500" />
      )}

      {/* Header: Borrower + Status */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700/60 flex items-center justify-center text-xs font-bold text-slate-400 shrink-0">
            {loan.borrower?.name?.charAt(0)?.toUpperCase() || 'B'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-semibold text-white truncate">
                {loan.borrower?.name || 'Anonymous'}
              </p>
              <CreditScoreBadge creditScore={loan.borrower?.creditScore} showTier={false} />
            </div>
            <p className="text-[10px] text-slate-600 font-mono">#{loan.id.slice(0, 8)}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {isMyLoan && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              Your Request
            </span>
          )}
          {isMyFundedLoan && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
              You Funded
            </span>
          )}
          <StatusBadge status={loan.status} size="sm" />
        </div>
      </div>

      {/* Amount */}
      <div>
        {loan.purpose && (
          <p className="text-[11px] text-slate-500 mb-1 truncate">{loan.purpose}</p>
        )}
        <p className="text-2xl font-bold text-white font-mono tracking-tight">
          {formatCurrency(loan.amount)}
        </p>
      </div>

      {/* Loan specs */}
      <div className="flex items-center gap-4 text-xs text-slate-400">
        <span className="flex items-center gap-1">
          <Percent className="w-3 h-3 text-slate-500" />
          <span className="font-mono font-semibold text-slate-300">{loan.interestRate}%</span>
        </span>
        <span className="flex items-center gap-1">
          <Clock className="w-3 h-3 text-slate-500" />
          <span className="font-mono font-semibold text-slate-300">{loan.tenureDays}d</span>
        </span>
        <span className="flex items-center gap-1 ml-auto">
          <IndianRupee className="w-3 h-3 text-emerald-500/70" />
          <span className="font-mono text-emerald-400 font-semibold">+₹{Math.round(estInterest)}</span>
        </span>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/60">
        <span className="text-[11px] text-slate-600 flex items-center gap-1">
          <MessageSquare className="w-3 h-3" />
          {offersCount === 0 ? 'No offers' : `${offersCount} offer${offersCount === 1 ? '' : 's'}`}
        </span>
        {loan.onChainLoanId && (
          <span className="text-[10px] font-mono text-indigo-500 flex items-center gap-0.5">
            <ShieldCheck className="w-3 h-3" />#{loan.onChainLoanId}
          </span>
        )}
      </div>

      <Link
        to={`/negotiate/${loan.id}`}
        className="btn-primary w-full text-xs font-semibold flex items-center justify-center gap-1.5 py-2"
      >
        <span>{getButtonLabel()}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}
