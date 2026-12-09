import { ExternalLink, Loader2, MessageCircle, RefreshCw, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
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
  whatsappHref?: string;
  whatsappLabel?: string;
  statusBadge?: string;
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
  whatsappHref,
  whatsappLabel = 'Notify on WhatsApp',
  statusBadge,
}: SchoolPreparingCardProps) {
  const heading = schoolName ? `Preparing ${schoolName}` : 'Preparing your school';

  const card = (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="w-full max-w-md rounded-3xl border border-cyan-200/80 bg-white/95 p-7 text-left shadow-[0_24px_65px_rgba(30,64,175,0.12)] backdrop-blur-xl dark:border-cyan-400/20 dark:bg-slate-900/90 dark:shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/25">
            <Sparkles size={18} />
          </div>
          <div>
            {statusBadge && (
              <span className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                {statusBadge}
              </span>
            )}
            <h2 className="text-lg font-black tracking-tight text-[#102b73] dark:text-white">
              {heading}
            </h2>
          </div>
        </div>
        <Loader2 className="mt-2 h-4 w-4 shrink-0 animate-spin text-cyan-600 dark:text-cyan-400" />
      </div>

      <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
        {description}
      </p>

      {details && details.length > 0 && (
        <div className="mt-4 space-y-1.5 rounded-2xl border border-cyan-100 bg-cyan-50/60 p-3.5 text-xs dark:border-white/10 dark:bg-black/25">
          {details.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3">
              <span className="text-slate-500 dark:text-slate-400">{row.label}</span>
              <span className="font-bold text-[#102b73] dark:text-slate-100">{row.value}</span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-white/10">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          {autoRefreshNote}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-500"
            >
              <MessageCircle size={13} />
              {whatsappLabel}
            </a>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          )}
          {setupHref && (
            <Link
              to={setupHref}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110"
            >
              {setupLabel}
              <ExternalLink size={12} />
            </Link>
          )}
          {loginHref && !setupHref && (
            <Link
              to={loginHref}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110"
            >
              {loginLabel}
              <ExternalLink size={12} />
            </Link>
          )}
        </div>
      </div>
    </motion.div>
  );

  if (!fullScreen) {
    return <div className="flex justify-center py-2">{card}</div>;
  }

  return (
    <div className="school-registration-page relative isolate min-h-screen w-full overflow-x-clip px-4 py-12 flex items-center justify-center">
      <div className="school-reg-sky absolute inset-0 -z-20" />
      <div className="school-reg-orb school-reg-orb-one absolute -left-20 top-20 -z-10 h-72 w-72 rounded-full bg-cyan-300/25 blur-3xl" />
      <div className="school-reg-orb school-reg-orb-two absolute right-0 top-0 -z-10 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl" />
      {card}
    </div>
  );
}
