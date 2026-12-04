import React from "react";
import {
  ArrowRight,
  Play,
  ShieldCheck,
  CheckCircle2,
  TrendingUp,
  Clock3,
  Receipt,
} from "lucide-react";
import { motion } from "framer-motion";
import { HERO_STATS } from "@/data/schoolosData";
import type { ModalType } from "./Navbar";

interface HeroProps {
  onOpenModal: (type: ModalType) => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenModal }) => {
  return (
    <section className="relative overflow-hidden pb-16 pt-10 sm:pb-20 sm:pt-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Cinematic Hero Stage */}
        <div className="relative overflow-hidden rounded-[2rem] border sm:rounded-[2.5rem]" style={{ borderColor: "var(--so-line)" }}>
          {/* Photograph */}
          <img
            src="images/hero-school.jpg"
            alt="Modern school campus at blue hour with students crossing the plaza"
            className="absolute inset-0 h-full w-full object-cover object-[62%_50%]"
          />
          {/* Scrims: readable copy on the left */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(100deg, rgba(7,17,31,0.94) 0%, rgba(7,17,31,0.86) 32%, rgba(7,17,31,0.45) 58%, rgba(7,17,31,0.18) 100%)",
            }}
          />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#07111f] to-transparent" />
          <div className="pointer-events-none absolute -left-20 top-0 h-72 w-72 rounded-full bg-cyan-400/25 blur-[100px]" />
          <div className="pointer-events-none absolute right-0 top-10 h-72 w-72 rounded-full bg-violet-500/25 blur-[110px]" />

          {/* Content */}
          <div className="relative z-10 px-6 py-14 sm:px-10 sm:py-20 lg:px-14 lg:py-24">
            <div className="max-w-2xl">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 backdrop-blur-md"
              >
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-300" />
                </span>
                Trusted by 128+ schools across Pakistan, the Gulf, the UK & Europe
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.06 }}
                className="mt-6 text-[2.6rem] font-extrabold leading-[1.03] tracking-[-0.045em] text-white sm:text-6xl lg:text-[4.4rem]"
              >
                Run your school.
                <br />
                <span className="so-gradient-text">Not your spreadsheets.</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.12 }}
                className="mt-6 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg"
              >
                Admissions, attendance, fee vouchers, exams, staff, timetables and parent
                communication â€” one connected workspace that replaces registers, receipt books and
                end-of-month panic.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.18 }}
                className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center"
              >
                <button
                  onClick={() => onOpenModal("register")}
                  className="so-cta-gradient group inline-flex items-center justify-center gap-2 rounded-2xl px-7 py-4 text-sm font-bold transition-all duration-300 hover:-translate-y-0.5"
                >
                  Register your school
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>

                <button
                  onClick={() => onOpenModal("demo")}
                  className="inline-flex items-center justify-center gap-2.5 rounded-2xl border border-white/20 bg-white/10 px-7 py-4 text-sm font-semibold text-white backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/15"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
                    <Play className="h-3 w-3 fill-white text-white" />
                  </span>
                  Watch a 3-minute walkthrough
                </button>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.26, duration: 0.5 }}
                className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-300"
              >
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                  Live in under a week
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" />
                  Your data is always exportable
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-violet-300" />
                  Unlimited user seats included
                </span>
              </motion.div>
            </div>

            {/* Floating glass outcome cards */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="mt-12 grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3 xl:absolute xl:bottom-10 xl:right-10 xl:mt-0 xl:w-[380px] xl:grid-cols-1"
            >
              {[
                {
                  icon: Clock3,
                  tone: "text-cyan-300",
                  title: "18 seconds",
                  desc: "to mark a full class register on a phone",
                },
                {
                  icon: Receipt,
                  tone: "text-violet-300",
                  title: "One voucher run",
                  desc: "for the whole school, dues tracked automatically",
                },
                {
                  icon: TrendingUp,
                  tone: "text-emerald-300",
                  title: "96% fee recovery",
                  desc: "average across schools after two terms",
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3.5 backdrop-blur-xl"
                >
                  <card.icon className={`h-5 w-5 shrink-0 ${card.tone}`} />
                  <div>
                    <p className="text-sm font-bold text-white">{card.title}</p>
                    <p className="text-[11px] leading-snug text-slate-300">{card.desc}</p>
                  </div>
                </div>
              ))}
            </motion.div>
          </div>
        </div>

        {/* Stats Strip */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5 }}
          className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4"
        >
          {HERO_STATS.map((stat) => (
            <div
              key={stat.label}
              className="so-card rounded-2xl px-5 py-5 transition-transform duration-300 hover:-translate-y-0.5"
            >
              <p className="text-2xl font-black tracking-tight sm:text-3xl">
                <span className="so-gradient-text">{stat.value}</span>
              </p>
              <p className="mt-1.5 text-xs leading-snug" style={{ color: "var(--so-muted)" }}>
                {stat.label}
              </p>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};


