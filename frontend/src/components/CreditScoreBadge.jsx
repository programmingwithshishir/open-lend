import { Sparkles } from 'lucide-react';

const tierStyles = {
  EXCELLENT: {
    label: 'Excellent',
    classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dot: 'bg-emerald-400',
  },
  GOOD: {
    label: 'Good',
    classes: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    dot: 'bg-sky-400',
  },
  FAIR: {
    label: 'Fair',
    classes: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dot: 'bg-amber-400',
  },
  RISKY: {
    label: 'Risky',
    classes: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    dot: 'bg-orange-400',
  },
  HIGH_RISK: {
    label: 'High Risk',
    classes: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    dot: 'bg-rose-400',
  },
};

export function getTierConfig(riskTier, score) {
  if (riskTier && tierStyles[riskTier]) return tierStyles[riskTier];
  if (score >= 750) return tierStyles.EXCELLENT;
  if (score >= 670) return tierStyles.GOOD;
  if (score >= 580) return tierStyles.FAIR;
  if (score >= 480) return tierStyles.RISKY;
  return tierStyles.HIGH_RISK;
}

export default function CreditScoreBadge({ creditScore, size = 'sm', showTier = true }) {
  if (!creditScore || creditScore.score == null) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium bg-slate-800/80 text-slate-400 border border-slate-700/60">
        <Sparkles className="w-2.5 h-2.5 text-slate-500" />
        New
      </span>
    );
  }

  const { score, riskTier, confidence, defaultProbability } = creditScore;
  const cfg = getTierConfig(riskTier, score);
  const pdText =
    defaultProbability != null ? ` · ${(defaultProbability * 100).toFixed(1)}% default risk` : '';

  return (
    <span
      title={`AI Virtual Credit Score: ${score}/900 (${cfg.label}${pdText}, ${confidence || 'MEDIUM'} confidence)`}
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold border ${
        size === 'md' ? 'px-3 py-1 text-xs' : 'px-2 py-0.5 text-[10px]'
      } ${cfg.classes}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} />
      <span className="font-mono font-bold">{score}</span>
      {showTier && <span className="opacity-85">· {cfg.label}</span>}
    </span>
  );
}
