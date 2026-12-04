import React from "react";
import { CheckCircle2, Sparkles, ArrowRight, Globe2 } from "lucide-react";
import { motion } from "framer-motion";
import { PRICING_FEATURES } from "@/data/schoolosData";
import type { ModalType } from "./Navbar";

interface PricingProps {
  onOpenModal: (type: ModalType) => void;
}

export const Pricing: React.FC<PricingProps> = ({ onOpenModal }) => {
  const [region, setRegion] = React.useState<"global" | "pakistan">("pakistan");
  const [annual, setAnnual] = React.useState(false);

  const price =
    region === "pakistan" ? (annual ? "PKR 2,500" : "PKR 3,000") : annual ? "$39" : "$49";

  return (
    <section id="pricing" className="border-b py-20 sm:py-28" style={{ borderColor: "var(--so-line)" }}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span
            className="inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
            style={{
              borderColor: "var(--so-line)",
              background: "var(--so-surface-soft)",
              color: "var(--so-accent)",
            }}
          >
            Straightforward pricing
          </span>
          <h2 className="mt-4 text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
            One plan. <span className="so-gradient-text">No per-student billing.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed" style={{ color: "var(--so-body)" }}>
            Everything a school needs to operate, in a single subscription â€” with unlimited users,
            so your team never gets locked out of a screen because of a seat count.
          </p>

          {/* Switchers */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <div
              className="inline-flex rounded-2xl border p-1"
              style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
            >
              <button
                onClick={() => setRegion("pakistan")}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  region === "pakistan" ? "so-cta-gradient" : "opacity-70 hover:opacity-100"
                }`}
              >
                Pakistan (PKR)
              </button>
              <button
                onClick={() => setRegion("global")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  region === "global" ? "so-cta-gradient" : "opacity-70 hover:opacity-100"
                }`}
              >
                <Globe2 className="h-3.5 w-3.5" />
                International (USD)
              </button>
            </div>

            <button
              onClick={() => setAnnual((v) => !v)}
              aria-pressed={annual}
              className="inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-semibold transition"
              style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
            >
              <span
                className={`relative h-4 w-7 rounded-full transition-colors ${
                  annual ? "bg-emerald-400/80" : "bg-slate-500/40"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${
                    annual ? "left-3.5" : "left-0.5"
                  }`}
                />
              </span>
              Pay annually and save 18%
            </button>
          </div>
        </motion.div>

        {/* Split plan card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5 }}
          className="so-card relative mt-12 overflow-hidden rounded-[2rem]"
        >
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-violet-500/15 blur-3xl" />

          <div className="relative z-10 grid grid-cols-1 gap-0 lg:grid-cols-12">
            {/* Plan overview */}
            <div className="p-7 sm:p-10 lg:col-span-6">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-400">
                <Sparkles className="h-3.5 w-3.5" />
                Professional Plan
              </div>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-[2.75rem] font-black leading-none tracking-tight sm:text-6xl">
                  <span className="so-gradient-text">{price}</span>
                </span>
                <span className="text-sm font-semibold" style={{ color: "var(--so-muted)" }}>
                  / month{annual ? " Â· billed yearly" : ""}
                </span>
              </div>

              <p className="mt-5 text-sm leading-relaxed" style={{ color: "var(--so-body)" }}>
                Unlimited students, unlimited staff, unlimited portals. Setup, data import
                assistance and guided onboarding are included â€” there is no implementation fee and
                no charge per login.
              </p>

              <div className="mt-6 flex flex-wrap gap-2">
                {["Unlimited students", "Unlimited staff", "All 12 modules", "Free onboarding"].map(
                  (chip) => (
                    <span
                      key={chip}
                      className="rounded-xl border px-3 py-1.5 text-xs font-semibold"
                      style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
                    >
                      {chip}
                    </span>
                  ),
                )}
              </div>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button
                  onClick={() => onOpenModal("register")}
                  className="so-cta-gradient group inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold transition-all hover:-translate-y-0.5"
                >
                  Start with your school
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
                <button
                  onClick={() => onOpenModal("demo")}
                  className="inline-flex items-center justify-center rounded-xl border px-6 py-3.5 text-sm font-semibold transition hover:opacity-85"
                  style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
                >
                  Talk to us about multi-campus
                </button>
              </div>

              <p className="mt-4 text-xs" style={{ color: "var(--so-muted)" }}>
                14-day guided trial Â· Cancel anytime Â· Full data export if you ever leave
              </p>
            </div>

            {/* Included list */}
            <div
              className="border-t p-7 sm:p-10 lg:col-span-6 lg:border-l lg:border-t-0"
              style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
            >
              <p className="text-sm font-bold uppercase tracking-wider" style={{ color: "var(--so-accent)" }}>
                Included from day one
              </p>
              <ul className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
                {PRICING_FEATURES.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span style={{ color: "var(--so-body)" }}>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};


