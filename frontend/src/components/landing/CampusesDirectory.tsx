import React from "react";
import { MapPin, ArrowUpRight, LogIn, Globe2 } from "lucide-react";
import { motion } from "framer-motion";
import { CAMPUSES } from "@/data/schoolosData";
import type { ModalType } from "./Navbar";

interface CampusesDirectoryProps {
  onOpenModal: (type: ModalType) => void;
}

export const CampusesDirectory: React.FC<CampusesDirectoryProps> = ({ onOpenModal }) => {
  return (
    <section id="schools" className="border-b py-20 sm:py-24" style={{ borderColor: "var(--so-line)" }}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          {/* Image band */}
          <div className="relative overflow-hidden rounded-[2rem] lg:col-span-5">
            <img
              src="images/global-campus.jpg"
              alt="Aerial view of connected school campuses at dusk"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(7,17,31,0.15) 0%, rgba(7,17,31,0.72) 65%, rgba(7,17,31,0.92) 100%)",
              }}
            />
            <div className="relative z-10 flex h-full min-h-[300px] flex-col justify-end p-7">
              <Globe2 className="h-6 w-6 text-cyan-300" />
              <p className="mt-3 text-xl font-extrabold leading-snug text-white">
                Every school gets its own public website, admission form and portals â€” live on the
                SchoolOS cloud in minutes.
              </p>
              <p className="mt-2 text-xs text-slate-300">
                Multi-tenant by design: each institution's data stays strictly separate.
              </p>
            </div>
          </div>

          {/* Copy + CTA */}
          <div className="flex flex-col justify-center lg:col-span-7 lg:pl-6">
            <span
              className="inline-flex w-fit items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
              style={{
                borderColor: "var(--so-line)",
                background: "var(--so-surface-soft)",
                color: "var(--so-accent)",
              }}
            >
              Schools on SchoolOS
            </span>
            <h2 className="mt-4 text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-4xl">
              From single campuses to <span className="so-gradient-text">multi-branch groups</span>
            </h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed" style={{ color: "var(--so-body)" }}>
              Grammar schools, international academies, girls' colleges and coaching institutes all
              run on the same platform â€” configured around their own classes, fee heads and boards.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                onClick={() => onOpenModal("register")}
                className="so-cta-gradient group inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-all hover:-translate-y-0.5"
              >
                Claim your school website
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
              <button
                onClick={() => onOpenModal("login")}
                className="inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition-all hover:-translate-y-0.5"
                style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
              >
                <LogIn className="h-4 w-4" />
                Find your campus portal
              </button>
            </div>
          </div>
        </div>

        {/* Campus cards */}
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CAMPUSES.map((campus, idx) => (
            <motion.div
              key={campus.name}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.45, delay: idx * 0.05 }}
              className="so-card flex flex-col justify-between rounded-2xl p-6 transition-all duration-300 hover:-translate-y-1"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${campus.gradient} text-lg font-extrabold text-white shadow-md`}
                    >
                      {campus.initial}
                    </div>
                    <div>
                      <h3 className="text-base font-bold leading-snug">{campus.name}</h3>
                      <p
                        className="mt-0.5 flex items-center gap-1 text-xs"
                        style={{ color: "var(--so-muted)" }}
                      >
                        <MapPin className="h-3 w-3" />
                        {campus.city}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Live
                  </span>
                </div>

                <div
                  className="mt-4 flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs"
                  style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
                >
                  <span style={{ color: "var(--so-muted)" }}>{campus.curriculum}</span>
                  <span className="font-bold">{campus.strength}</span>
                </div>
              </div>

              <button
                onClick={() => onOpenModal("login")}
                className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition hover:opacity-85"
                style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
              >
                Open school portal
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};


