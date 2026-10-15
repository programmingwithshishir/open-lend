import { useState } from 'react';
import { X, CheckCircle, AlertTriangle, Loader2, IndianRupee } from 'lucide-react';
import { repayLoan } from '../services/api';
import { formatCurrency, calculateInterest, calculateTotalRepayment } from '../utils/format';

export default function RepayModal({ isOpen, onClose, loan, user, onRepaid }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen || !loan) return null;

  const interest = calculateInterest(loan.amount, loan.interestRate, loan.tenureDays);
  const totalRepayment = calculateTotalRepayment(loan.amount, loan.interestRate, loan.tenureDays);
  const userBalance = user?.balance ?? 0;
  const hasSufficient = userBalance >= totalRepayment;

  const handleRepay = async () => {
    setError('');
    setLoading(true);
    try {
      await repayLoan(loan.id, { borrowerId: user.id });
      onRepaid?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Repayment failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-md" onClick={onClose} />
      <div className="relative bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 w-full max-w-md shadow-2xl overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-500" />

        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span>Repay Loan</span>
            <span className="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              #{loan.id.slice(0, 8)}
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Repay principal and accrued interest directly to the lender from your in-app wallet.
          </p>
        </div>

        {/* Repayment Breakdown Card */}
        <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 space-y-2.5 text-xs mb-5">
          <div className="flex items-center justify-between text-slate-400">
            <span>Principal Disbursed</span>
            <span className="font-mono text-slate-200">{formatCurrency(loan.amount)}</span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Interest ({loan.interestRate}% for {loan.tenureDays}d)</span>
            <span className="font-mono text-emerald-400">+₹{Math.round(interest)}</span>
          </div>
          <div className="flex items-center justify-between pt-2.5 border-t border-slate-800 font-bold text-white text-sm">
            <span>Total Repayment Due</span>
            <span className="font-mono text-emerald-400 text-base">
              {formatCurrency(totalRepayment)}
            </span>
          </div>
        </div>

        {/* Balance Status Card */}
        <div
          className={`p-3.5 rounded-2xl border text-xs mb-6 ${
            hasSufficient
              ? 'bg-slate-900 border-slate-800 text-slate-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Your Wallet Balance:</span>
            <span className="font-mono font-bold text-white">{formatCurrency(userBalance)}</span>
          </div>
          {!hasSufficient && (
            <p className="mt-2 text-[11px] text-rose-400 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              Insufficient balance. Please deposit funds on the Dashboard.
            </p>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs mb-4">
            {error}
          </div>
        )}

        <button
          onClick={handleRepay}
          disabled={!hasSufficient || loading}
          className="btn-success w-full py-3 text-xs font-semibold flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Processing Repayment…
            </>
          ) : (
            <>
              <CheckCircle className="w-4 h-4" />
              Confirm & Settle Repayment
            </>
          )}
        </button>
      </div>
    </div>
  );
}
