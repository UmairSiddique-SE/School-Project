import React from "react";
import { Check, ArrowRight, Quote } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { PERSONAS } from "@/data/schoolosData";
import type { ModalType } from "./Navbar";

interface BenefitsProps {
  onOpenModal: (type: ModalType) => void;
}

export const Benefits: React.FC<BenefitsProps> = ({ onOpenModal }) => {
  const [activeId, setActiveId] = React.useState(PERSONAS[0].id);
  const current = PERSONAS.find((p) => p.id === activeId) || PERSONAS[0];

  return (
    <section id="personas" className="border-b py-20 sm:py-28" style={{ borderColor: "var(--so-line)" }}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span
            className="inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
            style={{
              borderColor: "var(--so-line)",
              background: "var(--so-surface-soft)",
              color: "var(--so-accent)",
            }}
          >
            Who it's for
          </span>
          <h2 className="mt-4 text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
            Different jobs. <span className="so-gradient-text">One source of truth.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed" style={{ color: "var(--so-body)" }}>
            The same records, shaped for the person looking at them â€” so nobody argues about which
            register is correct.
          </p>
        </div>

        {/* Persona switcher */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-2.5">
          {PERSONAS.map((p) => {
            const selected = p.id === activeId;
            return (
              <button
                key={p.id}
                onClick={() => setActiveId(p.id)}
                aria-pressed={selected}
                className={`rounded-2xl border px-5 py-3 text-sm font-bold transition-all duration-300 hover:-translate-y-0.5 ${
                  selected ? "so-cta-gradient border-transparent shadow-lg" : ""
                }`}
                style={
                  !selected
                    ? { borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }
                    : undefined
                }
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Persona panel */}
        <div className="so-card mt-7 overflow-hidden rounded-[2rem]">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28 }}
              className="grid grid-cols-1 lg:grid-cols-12"
            >
              {/* Photograph */}
              <div className="relative min-h-[280px] lg:col-span-5">
                <img
                  src={current.image}
                  alt={current.imageAlt}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(7,17,31,0.1) 0%, rgba(7,17,31,0.62) 60%, rgba(7,17,31,0.9) 100%)",
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 p-6">
                  <div className="inline-flex rounded-2xl border border-white/20 bg-white/15 px-4 py-3 backdrop-blur-md">
                    <div>
                      <p className="text-2xl font-black text-white">{current.stat.value}</p>
                      <p className="text-xs text-slate-200">{current.stat.label}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Copy */}
              <div className="p-7 sm:p-10 lg:col-span-7">
                <p
                  className="text-xs font-bold uppercase tracking-[0.16em]"
                  style={{ color: "var(--so-accent)" }}
                >
                  {current.kicker}
                </p>
                <h3 className="mt-3 text-2xl font-extrabold leading-tight sm:text-[2.1rem]">
                  {current.title}
                </h3>
                <p className="mt-4 text-sm leading-relaxed sm:text-base" style={{ color: "var(--so-body)" }}>
                  {current.description}
                </p>

                <ul className="mt-6 space-y-3">
                  {current.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2.5 text-sm">
                      <span
                        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                        style={{ background: "var(--so-surface-soft)", color: "var(--so-accent)" }}
                      >
                        <Check className="h-3 w-3" />
                      </span>
                      <span style={{ color: "var(--so-body)" }}>{pt}</span>
                    </li>
                  ))}
                </ul>

                <button
                  onClick={() => onOpenModal("demo")}
                  className="so-cta-gradient group mt-8 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-all hover:-translate-y-0.5"
                >
                  See it from your role
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Time saved band */}
        <div className="so-card mt-6 flex flex-col items-start gap-5 rounded-[2rem] p-7 sm:flex-row sm:items-center sm:p-9">
          <Quote className="h-8 w-8 shrink-0 opacity-30" />
          <p className="text-lg font-semibold leading-relaxed sm:text-xl">
            â€œThe first week after go-live, our accounts office got four afternoons back. That is four
            afternoons of actual school work that used to disappear into fee slips.â€
          </p>
          <div className="shrink-0">
            <p className="text-sm font-bold">Ayesha Raza</p>
            <p className="text-xs" style={{ color: "var(--so-muted)" }}>
              Administrator Â· Crescent Valley College
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};


