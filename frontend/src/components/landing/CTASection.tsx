import React from "react";
import { ArrowRight, LogIn, ShieldCheck } from "lucide-react";
import { motion } from "framer-motion";
import type { ModalType } from "./Navbar";

interface CTASectionProps {
  onOpenModal: (type: ModalType) => void;
}

export const CTASection: React.FC<CTASectionProps> = ({ onOpenModal }) => {
  return (
    <section className="py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.55 }}
          className="relative overflow-hidden rounded-[2.25rem]"
        >
          {/* Photograph band */}
          <img
            src="images/graduation.jpg"
            alt="Graduating students celebrating at dusk"
            className="absolute inset-0 h-full w-full object-cover object-[50%_35%]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(7,17,31,0.82) 0%, rgba(7,17,31,0.88) 55%, rgba(7,17,31,0.95) 100%)",
            }}
          />
          <div className="pointer-events-none absolute -left-16 top-0 h-64 w-64 rounded-full bg-cyan-400/25 blur-[100px]" />
          <div className="pointer-events-none absolute -right-16 bottom-0 h-64 w-64 rounded-full bg-violet-500/30 blur-[110px]" />

          <div className="relative z-10 px-6 py-16 text-center sm:px-14 sm:py-20">
            <div className="mx-auto max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-bold text-cyan-200 backdrop-blur-md">
                <ShieldCheck className="h-3.5 w-3.5" />
                Free guided setup Â· No card required
              </div>

              <h2 className="mt-6 text-3xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl">
                Your next term could start with{" "}
                <span className="so-gradient-text">zero paper registers.</span>
              </h2>

              <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
                Bring your student list and fee structure. We will have your workspace, portals and
                school website ready before admissions week begins.
              </p>

              <div className="mt-9 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
                <button
                  onClick={() => onOpenModal("register")}
                  className="so-cta-gradient group inline-flex w-full items-center justify-center gap-2 rounded-2xl px-7 py-4 text-sm font-bold transition-all hover:-translate-y-0.5 sm:w-auto"
                >
                  Register your school
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>

                <button
                  onClick={() => onOpenModal("login")}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-7 py-4 text-sm font-semibold text-white backdrop-blur-md transition-all hover:-translate-y-0.5 hover:bg-white/15 sm:w-auto"
                >
                  <LogIn className="h-4 w-4" />
                  School login
                </button>
              </div>

              <p className="mt-6 text-xs text-slate-300">
                Serving schools in Pakistan, the UAE, Saudi Arabia, the UK, Switzerland & Singapore
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};


