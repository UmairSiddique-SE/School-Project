import { ExternalLink, Loader2, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';

type SchoolPreparingCardProps = {
  schoolName?: string;
  description?: string;
  autoRefreshNote?: string;
  setupHref?: string;
  setupLabel?: string;
  loginHref?: string;
  loginLabel?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
  fullScreen?: boolean;
  details?: Array<{ label: string; value: string }>;
};

export function SchoolPreparingCard({
  schoolName,
  description = "Your school's database and workspace are being set up. This takes about a minute — this page refreshes by itself. Then open the setup link you were given to finish.",
  autoRefreshNote = 'Auto-refreshing every 15 seconds',
  setupHref,
  setupLabel = 'Open setup link',
  loginHref,
  loginLabel = 'School login',
  onRefresh,
  refreshing = false,
  fullScreen = false,
  details,
}: SchoolPreparingCardProps) {
  const heading = schoolName ? `Preparing ${schoolName}` : 'Preparing your school';

  const card = (
    <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-7 text-left shadow-[0_8px_30px_rgba(15,23,42,0.06)] dark:border-white/10 dark:bg-slate-900/90 dark:shadow-2xl">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
          {heading}
        </h2>
        <Loader2 className="mt-1 h-4 w-4 shrink-0 animate-spin text-amber-600 dark:text-cyan-400" />
      </div>

      <p className="mt-2.5 text-sm leading-6 text-slate-600 dark:text-slate-300">
        {description}
      </p>

      {details && details.length > 0 && (
        <div className="mt-4 space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 text-xs dark:border-white/10 dark:bg-black/25">
          {details.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3">
              <span className="text-slate-500 dark:text-slate-400">{row.label}</span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">{row.value}</span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-white/10">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          {autoRefreshNote}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          )}
          {setupHref && (
            <Link
              to={setupHref}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 dark:bg-cyan-500 dark:text-slate-950"
            >
              {setupLabel}
              <ExternalLink size={12} />
            </Link>
          )}
          {loginHref && !setupHref && (
            <Link
              to={loginHref}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 dark:bg-cyan-500 dark:text-slate-950"
            >
              {loginLabel}
              <ExternalLink size={12} />
            </Link>
          )}
        </div>
      </div>
    </div>
  );

  if (!fullScreen) {
    return <div className="flex justify-center py-4">{card}</div>;
  }

  return (
    <div className="min-h-screen bg-[#f7f6f1] px-4 py-12 flex items-center justify-center dark:bg-slate-950">
      {card}
    </div>
  );
}
