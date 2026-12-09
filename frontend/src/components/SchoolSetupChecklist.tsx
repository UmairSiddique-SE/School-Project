import { ArrowRight, Check, Rocket, X } from 'lucide-react';
import type { SchoolSetupStep } from '@/utils/schoolSetupChecklist';

type SchoolSetupChecklistProps = {
  steps: SchoolSetupStep[];
  onOpenStep: (path: string) => void;
  onDismiss: () => void;
};

export function SchoolSetupChecklist({
  steps,
  onOpenStep,
  onDismiss,
}: SchoolSetupChecklistProps) {
  const totalCount = steps.length;
  const doneCount = steps.filter((s) => s.done).length;
  if (totalCount === 0 || doneCount >= totalCount) return null;
  const nextStep = steps.find((s) => !s.done) || null;
  const progressPercent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  return (
    <section
      aria-label="School setup checklist"
      className="relative overflow-hidden rounded-3xl border border-orange-200/80 bg-gradient-to-br from-[#fffaf5] via-white to-[#fff7ed] p-5 shadow-sm sm:p-6 dark:border-orange-500/20 dark:from-slate-900 dark:via-card dark:to-orange-950/15"
    >
      {/* Subtle decorative corner glow matching reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-orange-200/40 blur-2xl dark:bg-orange-500/10"
      />

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/20">
            <Rocket size={20} />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-black tracking-tight text-slate-900 dark:text-white sm:text-lg">
              Finish setting up your school
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-400">
              {doneCount} of {totalCount} done. Each step opens the right page.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {nextStep ? (
            <button
              type="button"
              onClick={() => onOpenStep(nextStep.path)}
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-90 dark:bg-white dark:text-slate-900"
            >
              <span>{nextStep.ctaLabel}</span>
              <ArrowRight size={14} />
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3.5 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <Check size={14} strokeWidth={2.5} />
              Setup complete
            </span>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss setup checklist"
            title="Dismiss setup checklist"
            className="rounded-full p-2 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="relative mt-4 h-1.5 w-full overflow-hidden rounded-full bg-orange-100 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all duration-500"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* 8-step grid */}
      <div className="relative mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step) => {
          const isNext = nextStep?.id === step.id;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onOpenStep(step.path)}
              className={`group flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs transition ${
                step.done
                  ? 'text-slate-500 hover:bg-orange-100/40 dark:text-slate-400 dark:hover:bg-white/5'
                  : isNext
                    ? 'border border-orange-200/90 bg-orange-100/60 font-semibold text-slate-900 shadow-xs hover:bg-orange-100 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-white'
                    : 'font-medium text-slate-700 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-white/5'
              }`}
            >
              {step.done ? (
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-orange-500 text-orange-600 dark:border-orange-400 dark:text-orange-400">
                  <Check size={10} strokeWidth={3} />
                </span>
              ) : (
                <span
                  className={`h-4 w-4 shrink-0 rounded-full border ${
                    isNext
                      ? 'border-slate-500 dark:border-orange-300'
                      : 'border-slate-400/70 group-hover:border-slate-600 dark:border-slate-500'
                  }`}
                />
              )}
              <span className={`truncate ${step.done ? 'line-through' : ''}`}>
                {step.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
