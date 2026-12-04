import React from "react";
import { ShieldCheck, Smartphone, Layers3, Globe2 } from "lucide-react";
import { motion } from "framer-motion";
import { TRUST_ITEMS } from "@/data/schoolosData";

const PILLARS = [
  {
    icon: Layers3,
    title: "One record, not five registers",
    description:
      "A student's admission, attendance, fees, results and documents live on a single profile that every role can trust.",
    tone: "text-cyan-400",
    bg: "bg-cyan-500/10",
  },
  {
    icon: Smartphone,
    title: "Built for the phone in their hand",
    description:
      "Teachers mark attendance between periods, parents check dues on the bus home â€” the interface fits real school days.",
    tone: "text-violet-400",
    bg: "bg-violet-500/10",
  },
  {
    icon: ShieldCheck,
    title: "Locked down by role",
    description:
      "Admins, teachers, parents and students each see exactly what they should. Every sensitive action is logged.",
    tone: "text-emerald-400",
    bg: "bg-emerald-500/10",
  },
];

export const SocialProof: React.FC = () => {
  return (
    <section
      aria-label="Why schools choose SchoolOS"
      className="border-y py-14 sm:py-16"
      style={{ borderColor: "var(--so-line)" }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {PILLARS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                className="so-card rounded-2xl p-6 transition-all duration-300 hover:-translate-y-1"
              >
                <div
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${item.bg} ${item.tone}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold tracking-tight">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--so-body)" }}>
                  {item.description}
                </p>
              </motion.div>
            );
          })}
        </div>

        {/* Compatibility marquee */}
        <div className="mt-11 border-t pt-8" style={{ borderColor: "var(--so-line)" }}>
          <p
            className="mb-5 flex items-center justify-center gap-2 text-center text-[11px] font-bold uppercase tracking-[0.18em]"
            style={{ color: "var(--so-muted)" }}
          >
            <Globe2 className="h-3.5 w-3.5" style={{ color: "var(--so-accent)" }} />
            Works with the boards and curricula your school already follows
          </p>

          <div className="relative overflow-hidden">
            <div className="animate-marquee flex w-max items-center gap-9 sm:gap-14">
              {[...TRUST_ITEMS, ...TRUST_ITEMS].map((label, i) => (
                <div
                  key={`${label}-${i}`}
                  className="flex items-center gap-3 whitespace-nowrap text-sm font-semibold opacity-70 transition-opacity hover:opacity-100"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: "var(--so-accent)" }}
                  />
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <div
              className="pointer-events-none absolute inset-y-0 left-0 w-16"
              style={{
                background: "linear-gradient(90deg, var(--so-bg), transparent)",
              }}
            />
            <div
              className="pointer-events-none absolute inset-y-0 right-0 w-16"
              style={{
                background: "linear-gradient(270deg, var(--so-bg), transparent)",
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
};


