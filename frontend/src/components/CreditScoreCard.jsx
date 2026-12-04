import { useState } from 'react';
import {
  Sparkles,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Minus,
  ShieldAlert,
  SlidersHorizontal,
  Loader2,
  Info,
} from 'lucide-react';
import { recalculateCreditScore, simulateCreditScore } from '../services/api';
import { getTierConfig } from './CreditScoreBadge';
import { formatDate } from '../utils/format';

export default function CreditScoreCard({
  userId,
  creditScore,
  history = [],
  onUpdated,
}) {
  const [refreshing, setRefreshing] = useState(false);
  const [simAmount, setSimAmount] = useState('5000');
  const [simPurpose, setSimPurpose] = useState('College Textbook & Lab Hardware');
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);
  const [showSim, setShowSim] = useState(false);

  const score = creditScore?.score ?? 635;
  const riskTier = creditScore?.riskTier ?? 'FAIR';
  const confidence = creditScore?.confidence ?? 'LOW';
  const defaultProb = creditScore?.defaultProbability ?? 0.14;
  const topFactors = Array.isArray(creditScore?.topFactors) ? creditScore.topFactors : [];
  const modelVersion = creditScore?.modelVersion ?? 'lgbm-behavioral-v1.0';
  const cfg = getTierConfig(riskTier, score);

  // Gauge arc math (300 - 900 range mapped to 0% - 100%)
  const pct = Math.max(0, Math.min(1, (score - 300) / 600));
  const radius = 56;
  const circumference = Math.PI * radius; // Semi-circle
  const strokeOffset = circumference * (1 - pct);

  const gaugeStrokeColor =
    score >= 750
      ? '#34d399'
      : score >= 670
      ? '#38bdf8'
      : score >= 580
      ? '#fbbf24'
      : score >= 480
      ? '#fb923c'
      : '#fb7185';

  const handleRecalculate = async () => {
    try {
      setRefreshing(true);
      await recalculateCreditScore(userId);
      if (onUpdated) await onUpdated();
    } catch (err) {
      console.error('Failed to recalculate credit score:', err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleSimulate = async (e) => {
    e.preventDefault();
    try {
      setSimLoading(true);
      const res = await simulateCreditScore(userId, {
        amount: parseFloat(simAmount) || 5000,
        purpose: simPurpose,
      });
      setSimResult(res);
    } catch (err) {
      console.error('Simulation failed:', err);
    } finally {
      setSimLoading(false);
    }
  };

  const recentHistory = history.slice(-8);

  return (
    <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white">AI Virtual Credit Score</h2>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-800 text-slate-400 border border-slate-700">
                {modelVersion}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Computed from repayment punctuality, wallet cashflow, negotiation conduct &amp; account trust
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSim((v) => !v)}
            className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
            <span>What-If</span>
          </button>
          <button
            type="button"
            onClick={handleRecalculate}
            disabled={refreshing}
            className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Scoring…' : 'Recalculate'}</span>
          </button>
        </div>
      </div>

      {/* Main Content Grid: Gauge + SHAP Behavioral Drivers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Score Gauge & Meta */}
        <div className="lg:col-span-4 bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 flex flex-col items-center justify-between">
          <div className="relative w-44 h-28 flex items-end justify-center">
            <svg viewBox="0 0 140 82" className="w-full h-full overflow-visible">
              {/* Background arc */}
              <path
                d="M 14 70 A 56 56 0 0 1 126 70"
                fill="none"
                stroke="#1e293b"
                strokeWidth="12"
                strokeLinecap="round"
              />
              {/* Value arc */}
              <path
                d="M 14 70 A 56 56 0 0 1 126 70"
                fill="none"
                stroke={gaugeStrokeColor}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute bottom-1 text-center">
              <p className="text-3xl font-extrabold text-white font-mono tracking-tight leading-none">
                {score}
              </p>
              <p className="text-[10px] text-slate-500 font-mono mt-1">300 – 900 SCALE</p>
            </div>
          </div>

          <div className="w-full grid grid-cols-3 gap-2 pt-4 mt-3 border-t border-slate-800/80 text-center">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-500 block">Tier</span>
              <span className={`inline-block mt-0.5 text-[11px] font-bold px-2 py-0.5 rounded-full border ${cfg.classes}`}>
                {cfg.label}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-500 block">Default PD</span>
              <span className="text-xs font-bold font-mono text-slate-200 mt-1 block">
                {(defaultProb * 100).toFixed(1)}%
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-500 block">Confidence</span>
              <span className="text-xs font-bold font-mono text-slate-200 mt-1 block">
                {confidence}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Top Behavioral Drivers (SHAP) + Trend */}
        <div className="lg:col-span-8 flex flex-col justify-between gap-4">
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 flex-1">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Top Behavioral Factors (Explainable AI)
              </h3>
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <Info className="w-3 h-3" />
                Point impact vs. baseline
              </span>
            </div>

            {topFactors.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                Complete loans, deposits, or negotiations to unlock detailed factor attributions.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {topFactors.map((factor, idx) => {
                  const isPos = factor.direction === 'POSITIVE';
                  const isNeg = factor.direction === 'NEGATIVE';
                  return (
                    <div
                      key={`${factor.feature}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-900/80 border border-slate-800/80"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isPos ? (
                          <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : isNeg ? (
                          <TrendingDown className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        ) : (
                          <Minus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-200 truncate">
                            {factor.label}
                          </p>
                          <p className="text-[10px] font-mono text-slate-500 truncate">
                            {factor.value}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-xs font-bold font-mono shrink-0 ${
                          isPos
                            ? 'text-emerald-400'
                            : isNeg
                            ? 'text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {factor.impactPoints > 0
                          ? `+${factor.impactPoints}`
                          : factor.impactPoints === 0
                          ? 'Prior'
                          : factor.impactPoints}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Score History Strip */}
          {recentHistory.length > 0 && (
            <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Recent Score Trajectory
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {recentHistory.map((h, i) => (
                  <div
                    key={h.id || i}
                    title={`${h.triggerEvent} on ${formatDate(h.createdAt)}`}
                    className="flex items-center gap-1.5 text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800"
                  >
                    <span className="font-bold text-white">{h.score}</span>
                    <span className="text-[10px] text-slate-500">
                      {h.triggerEvent.replace('LOAN_', '').replace('_', ' ').toLowerCase()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Interactive What-If Simulator */}
      {showSim && (
        <div className="bg-slate-950/80 border border-indigo-500/30 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              What-If Loan Request Simulator (Preview without saving)
            </h3>
          </div>
          <form onSubmit={handleSimulate} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3">
              <label className="label text-[11px]">Prospective Amount (₹)</label>
              <input
                type="number"
                min="100"
                className="input py-1.5 text-xs font-mono"
                value={simAmount}
                onChange={(e) => setSimAmount(e.target.value)}
              />
            </div>
            <div className="sm:col-span-6">
              <label className="label text-[11px]">Prospective Purpose</label>
              <input
                type="text"
                className="input py-1.5 text-xs"
                value={simPurpose}
                onChange={(e) => setSimPurpose(e.target.value)}
                placeholder="e.g., Semester Tuition Fees or Personal urgent"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={simLoading}
                className="btn-primary w-full py-2 text-xs flex items-center justify-center gap-1.5"
              >
                {simLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                Preview Impact
              </button>
            </div>
          </form>

          {simResult && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800 text-xs">
              <div className="flex items-center gap-3">
                <span className="text-slate-400">Simulated Score:</span>
                <span className="text-lg font-extrabold font-mono text-white">
                  {simResult.score}
                </span>
                <span
                  className={`font-mono font-bold ${
                    simResult.score - score > 0
                      ? 'text-emerald-400'
                      : simResult.score - score < 0
                      ? 'text-rose-400'
                      : 'text-slate-400'
                  }`}
                >
                  ({simResult.score - score >= 0 ? `+${simResult.score - score}` : simResult.score - score} pts)
                </span>
              </div>
              <span className="text-[11px] text-slate-400">
                Simulated Default Risk: <strong className="text-white">{(simResult.defaultProbability * 100).toFixed(1)}%</strong> ({simResult.riskTier})
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
