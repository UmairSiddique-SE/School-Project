import React from "react";
import { Star, Quote } from "lucide-react";
import { motion } from "framer-motion";
import { TESTIMONIALS } from "@/data/schoolosData";

export const Testimonials: React.FC = () => {
  return (
    <section
      id="testimonials"
      className="border-b py-20 sm:py-28"
      style={{ borderColor: "var(--so-line)" }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-2xl text-center"
        >
          <span
            className="inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
            style={{
              borderColor: "var(--so-line)",
              background: "var(--so-surface-soft)",
              color: "var(--so-accent)",
            }}
          >
            In their words
          </span>
          <h2 className="mt-4 text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
            The people who stopped <span className="so-gradient-text">printing fee slips</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed" style={{ color: "var(--so-body)" }}>
            Real feedback from principals, coordinators and administrators running their schools on
            SchoolOS every day.
          </p>
        </motion.div>

        <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {TESTIMONIALS.map((t, idx) => (
            <motion.article
              key={t.name}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.45, delay: idx * 0.08 }}
              className="so-card flex flex-col justify-between rounded-3xl p-7 transition-all duration-300 hover:-translate-y-1"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex gap-1 text-amber-400" aria-label="5 out of 5 stars">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  <span
                    className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                    style={{
                      borderColor: "var(--so-line)",
                      background: "var(--so-surface-soft)",
                      color: "var(--so-accent)",
                    }}
                  >
                    {t.badge}
                  </span>
                </div>

                <Quote className="mt-5 h-6 w-6 opacity-30" />
                <blockquote
                  className="mt-3 text-sm leading-relaxed sm:text-base"
                  style={{ color: "var(--so-body)" }}
                >
                  â€œ{t.quote}â€
                </blockquote>
              </div>

              <div
                className="mt-7 flex items-center gap-3.5 border-t pt-5"
                style={{ borderColor: "var(--so-line)" }}
              >
                <img
                  src={t.avatar}
                  alt={t.name}
                  loading="lazy"
                  className="h-11 w-11 rounded-full object-cover ring-2 ring-cyan-400/30"
                />
                <div>
                  <p className="text-sm font-bold">{t.name}</p>
                  <p className="text-xs" style={{ color: "var(--so-muted)" }}>
                    {t.role}
                  </p>
                  <p className="text-[11px] font-semibold" style={{ color: "var(--so-accent)" }}>
                    {t.institution}
                  </p>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
};


