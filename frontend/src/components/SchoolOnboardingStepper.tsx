import { Check } from 'lucide-react';
import { motion } from 'framer-motion';

export type OnboardingFlowStep = 1 | 2 | 3 | 4;

const STEPS: Array<{ step: OnboardingFlowStep; label: string }> = [
  { step: 1, label: 'School Details' },
  { step: 2, label: 'Verify OTP' },
  { step: 3, label: 'Payment' },
  { step: 4, label: 'Approval & Launch' },
];

export function SchoolOnboardingStepper({ currentStep }: { currentStep: OnboardingFlowStep }) {
  const percent = ((currentStep - 1) / (STEPS.length - 1)) * 100;

  return (
    <div className="mb-6">
      <div className="mb-3 flex items-center justify-between text-[11px] font-black uppercase tracking-[.16em] text-slate-400 dark:text-slate-500">
        <span>Step 0{currentStep} / 0{STEPS.length}</span>
        <span className="text-cyan-600 dark:text-cyan-400">
          {STEPS.find((s) => s.step === currentStep)?.label}
        </span>
      </div>

      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
        <motion.div
          initial={false}
          animate={{ width: `${Math.max(14, percent)}%` }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600"
        />
      </div>

      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {STEPS.map((item) => {
          const done = item.step < currentStep;
          const active = item.step === currentStep;
          return (
            <div
              key={item.step}
              className={`flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-[11px] font-bold transition ${
                active
                  ? 'bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:ring-cyan-400/25'
                  : done
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              <span
                className={`grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] font-black ${
                  done
                    ? 'bg-emerald-500 text-white'
                    : active
                      ? 'bg-gradient-to-br from-cyan-500 to-blue-600 text-white'
                      : 'bg-slate-200 text-slate-500 dark:bg-white/10 dark:text-slate-400'
                }`}
              >
                {done ? <Check size={10} strokeWidth={3} /> : item.step}
              </span>
              <span className="truncate">{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
