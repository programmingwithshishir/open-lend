export default function StatsCard({ icon: Icon, label, value, sub, trend, color = 'indigo' }) {
  const colorMap = {
    indigo: 'from-indigo-600/20 to-indigo-500/5 text-indigo-400 border-indigo-500/20',
    emerald: 'from-emerald-600/20 to-emerald-500/5 text-emerald-400 border-emerald-500/20',
    amber: 'from-amber-600/20 to-amber-500/5 text-amber-400 border-amber-500/20',
    sky: 'from-sky-600/20 to-sky-500/5 text-sky-400 border-sky-500/20',
  };

  const selectedColor = colorMap[color] || colorMap.indigo;

  return (
    <div className="card card-hover relative overflow-hidden group">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {label}
          </p>
          <p className="text-2xl lg:text-3xl font-extrabold text-white mt-1.5 font-mono tracking-tight">
            {value}
          </p>
        </div>

        {Icon && (
          <div
            className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${selectedColor} border flex items-center justify-center shrink-0 shadow-sm transition-transform group-hover:scale-105`}
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>

      {(sub || trend) && (
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
          {trend && (
            <span className="font-semibold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded-md text-[10px]">
              {trend}
            </span>
          )}
          {sub && <span className="text-slate-500">{sub}</span>}
        </div>
      )}
    </div>
  );
}
