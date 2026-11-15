import { useState } from 'react';
import { X, Plus, Sparkles, Calculator, Info, Loader2 } from 'lucide-react';
import { createLoan } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { calculateInterest, calculateTotalRepayment, formatCurrency } from '../utils/format';

const PRESET_AMOUNTS = [3000, 5000, 8000, 10000];
const PRESET_TENURES = [14, 30, 45, 60];
const SAMPLE_PURPOSES = [
  'College Semester Tuition & Exam Fees',
  'Laptop Upgrade for Machine Learning Lab',
  'Engineering Reference Textbooks & Kit',
  'IoT & Robotics Hardware Project Prototype',
];

export default function CreateLoanModal({ isOpen, onClose, onCreated }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    amount: '5000',
    interestRate: '10.5',
    tenureDays: '30',
    purpose: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const estInterest = calculateInterest(form.amount, form.interestRate, form.tenureDays);
  const totalRepayment = calculateTotalRepayment(form.amount, form.interestRate, form.tenureDays);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      setError('Please sign in first to create a loan request');
      return;
    }
    if (user.role !== 'BORROWER' && user.role !== 'ADMIN') {
      setError(`Access Denied: Only registered Borrowers can post loan requests. Your current role is "${user.role}". Please switch to a Borrower account.`);
      return;
    }
    setError('');
    setLoading(true);

    try {
      await createLoan({
        borrowerId: user.id,
        amount: parseFloat(form.amount),
        interestRate: parseFloat(form.interestRate),
        tenureDays: parseInt(form.tenureDays),
        purpose: form.purpose.trim() || 'General College Expense',
      });
      onCreated?.();
      onClose();
      setForm({ amount: '5000', interestRate: '10.5', tenureDays: '30', purpose: '' });
    } catch (err) {
      setError(err.message || 'Failed to post loan request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={onClose} />
      <div className="relative bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 w-full max-w-lg shadow-2xl overflow-hidden">
        {/* Top ambient glow */}
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500" />

        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span>Request a Microloan</span>
            <span className="text-xs bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded-full font-medium">
              Zero Collateral
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Publish your loan terms to peer lenders on the marketplace.
          </p>
        </div>

        {user?.role === 'LENDER' && (
          <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <div>
              <p className="font-semibold">Logged in as a Lender</p>
              <p className="text-slate-400 mt-0.5">
                Lenders provide funding and cannot request microloans. To create a loan request, switch to a Borrower account.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Amount Field */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="label mb-0">Loan Amount (₹ INR)</label>
              <div className="flex gap-1.5">
                {PRESET_AMOUNTS.map((amt) => (
                  <button
                    type="button"
                    key={amt}
                    onClick={() => setForm({ ...form, amount: String(amt) })}
                    className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 hover:text-indigo-300 hover:bg-slate-700 transition-colors font-mono"
                  >
                    ₹{amt.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              className="input font-mono text-base"
              placeholder="5000"
              min="500"
              max="50000"
              step="100"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              required
            />
          </div>

          {/* APR and Tenure Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Interest Rate (% APR)</label>
              <input
                type="number"
                className="input font-mono"
                placeholder="10.5"
                min="0"
                max="40"
                step="0.5"
                value={form.interestRate}
                onChange={(e) => setForm({ ...form, interestRate: e.target.value })}
                required
              />
              <span className="text-[10px] text-slate-500 mt-1 block">
                Typical range: 8% - 15%
              </span>
            </div>

            <div>
              <label className="label">Tenure (Days)</label>
              <input
                type="number"
                className="input font-mono"
                placeholder="30"
                min="7"
                max="180"
                value={form.tenureDays}
                onChange={(e) => setForm({ ...form, tenureDays: e.target.value })}
                required
              />
              <div className="flex gap-1 mt-1">
                {PRESET_TENURES.map((days) => (
                  <button
                    type="button"
                    key={days}
                    onClick={() => setForm({ ...form, tenureDays: String(days) })}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 hover:text-indigo-300 transition-colors"
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Purpose Field */}
          <div>
            <label className="label">Loan Purpose / Reason</label>
            <input
              type="text"
              className="input"
              placeholder="e.g. Textbooks, Lab kit, Tuition..."
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              list="sample-purposes"
            />
            <datalist id="sample-purposes">
              {SAMPLE_PURPOSES.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>

          {/* Live Loan Calculation Box */}
          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800/80 space-y-2 text-xs">
            <div className="flex items-center gap-1.5 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
              <Calculator className="w-3.5 h-3.5 text-indigo-400" />
              <span>Estimated Repayment Breakdown</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Principal Amount</span>
              <span className="font-mono text-slate-200">
                {formatCurrency(form.amount || 0)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Est. Interest Cost</span>
              <span className="font-mono text-emerald-400">
                +₹{Math.round(estInterest)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 font-bold text-white">
              <span>Total Repayable Amount</span>
              <span className="font-mono text-indigo-300 text-sm">
                {formatCurrency(totalRepayment)}
              </span>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-3 text-sm flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Posting Request…
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                Publish Loan Request
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
