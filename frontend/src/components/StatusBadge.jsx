const statusConfig = {
  OPEN: {
    label: 'Open for Offers',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    dotClass: 'bg-emerald-400 animate-pulse',
  },
  NEGOTIATING: {
    label: 'Negotiating',
    badgeClass: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
    dotClass: 'bg-amber-400',
  },
  FINALIZED: {
    label: 'Finalized & Anchored',
    badgeClass: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/25',
    dotClass: 'bg-indigo-400',
  },
  REPAID: {
    label: 'Fully Repaid',
    badgeClass: 'bg-teal-500/10 text-teal-300 border-teal-500/25',
    dotClass: 'bg-teal-400',
  },
  DEFAULTED: {
    label: 'Defaulted',
    badgeClass: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
    dotClass: 'bg-rose-400',
  },
  CANCELLED: {
    label: 'Cancelled',
    badgeClass: 'bg-slate-500/10 text-slate-400 border-slate-500/25',
    dotClass: 'bg-slate-400',
  },
};

export default function StatusBadge({ status, size = 'sm' }) {
  const config = statusConfig[status] || statusConfig.OPEN;
  const isSm = size === 'sm';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium border shadow-xs ${
        isSm ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm'
      } ${config.badgeClass}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${config.dotClass}`} />
      {config.label}
    </span>
  );
}
