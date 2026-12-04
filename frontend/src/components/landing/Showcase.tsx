import React from "react";
import { CheckCircle2, ArrowRight, Play, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { TOUR_TABS } from "@/data/schoolosData";
import type { ModalType } from "./Navbar";

interface ShowcaseProps {
  onOpenModal: (type: ModalType) => void;
}

export const Showcase: React.FC<ShowcaseProps> = ({ onOpenModal }) => {
  const [activeTab, setActiveTab] = React.useState(TOUR_TABS[0].id);
  const current = TOUR_TABS.find((t) => t.id === activeTab) || TOUR_TABS[0];

  return (
    <section id="product" className="border-b py-20 sm:py-28" style={{ borderColor: "var(--so-line)" }}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
              style={{
                borderColor: "var(--so-line)",
                background: "var(--so-surface-soft)",
                color: "var(--so-accent)",
              }}
            >
              <Play className="h-3 w-3" />
              Inside the product
            </span>
            <h2 className="mt-4 text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
              See how a school day{" "}
              <span className="so-gradient-text">actually runs on SchoolOS</span>
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed" style={{ color: "var(--so-body)" }}>
            Four workflows cover most of the paperwork in a school. Click through each one â€” every
            number below is a live sample from a demo campus.
          </p>
        </div>

        {/* Tabs */}
        <div className="mt-9 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {TOUR_TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={selected}
                className={`relative overflow-hidden rounded-2xl border px-4 py-3.5 text-left transition-all duration-300 ${
                  selected ? "so-cta-gradient border-transparent shadow-xl" : "hover:-translate-y-0.5"
                }`}
                style={
                  !selected
                    ? {
                        borderColor: "var(--so-line)",
                        background: "var(--so-surface-soft)",
                      }
                    : undefined
                }
              >
                <span
                  className={`block text-[10px] font-bold uppercase tracking-[0.16em] ${
                    selected ? "opacity-80" : ""
                  }`}
                  style={selected ? undefined : { color: "var(--so-accent)" }}
                >
                  Workflow {String(TOUR_TABS.indexOf(tab) + 1).padStart(2, "0")}
                </span>
                <span className="mt-1 block text-sm font-bold">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Panel */}
        <div className="so-card mt-6 overflow-hidden rounded-[2rem]">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28 }}
              className="grid grid-cols-1 lg:grid-cols-12"
            >
              {/* Copy */}
              <div className="p-7 sm:p-10 lg:col-span-6">
                <p className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: "var(--so-accent)" }}>
                  {current.kicker}
                </p>
                <h3 className="mt-3 text-2xl font-extrabold leading-tight sm:text-[2rem]">
                  {current.title}
                </h3>
                <p className="mt-4 text-sm leading-relaxed sm:text-base" style={{ color: "var(--so-body)" }}>
                  {current.description}
                </p>

                <ul className="mt-6 space-y-3">
                  {current.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5 text-sm">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span style={{ color: "var(--so-body)" }}>{b}</span>
                    </li>
                  ))}
                </ul>

                {/* Metrics */}
                <div className="mt-7 grid grid-cols-2 gap-3">
                  {current.metrics.map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-2xl border px-4 py-3"
                      style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
                    >
                      <p className="text-xl font-extrabold tracking-tight sm:text-2xl">{value}</p>
                      <p className="mt-0.5 text-[11px]" style={{ color: "var(--so-muted)" }}>
                        {label}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-7">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Workflow completion</span>
                    <span style={{ color: "var(--so-accent)" }}>{current.completion}%</span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-500/20">
                    <motion.div
                      key={current.id}
                      initial={{ width: 0 }}
                      animate={{ width: `${current.completion}%` }}
                      transition={{ duration: 0.7, ease: "easeOut" }}
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-indigo-400 to-violet-400"
                    />
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <button
                    onClick={() => onOpenModal("register")}
                    className="so-cta-gradient group inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-all hover:-translate-y-0.5"
                  >
                    Try it with your school data
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </button>
                  <button
                    onClick={() => onOpenModal("demo")}
                    className="text-sm font-semibold underline underline-offset-4 opacity-80 transition hover:opacity-100"
                  >
                    Book a guided walkthrough
                  </button>
                </div>
              </div>

              {/* Photograph */}
              <div className="relative min-h-[320px] lg:col-span-6">
                <img
                  src={current.image}
                  alt={current.imageAlt}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(90deg, var(--so-surface-strong) 0%, rgba(10,22,40,0.35) 22%, rgba(10,22,40,0.12) 55%, rgba(10,22,40,0.5) 100%)",
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 p-6">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    {current.statusTag}
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};


