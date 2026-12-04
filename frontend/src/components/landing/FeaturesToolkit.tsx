import React from "react";
import { motion } from "framer-motion";
import { TOOLKIT_MODULES } from "@/data/schoolosData";

const TAGS = [
  "Everything",
  "Enrollment",
  "Daily Ops",
  "Finance",
  "Academics",
  "Learning",
  "Communication",
  "Cloud",
];

export const FeaturesToolkit: React.FC = () => {
  const [selectedTag, setSelectedTag] = React.useState("Everything");

  const filtered =
    selectedTag === "Everything"
      ? TOOLKIT_MODULES
      : TOOLKIT_MODULES.filter((m) => m.tag === selectedTag);

  return (
    <section id="toolkit" className="border-b py-20 sm:py-28" style={{ borderColor: "var(--so-line)" }}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5 }}
          className="flex flex-col justify-between gap-7 lg:flex-row lg:items-end"
        >
          <div className="max-w-2xl">
            <span
              className="inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
              style={{
                borderColor: "var(--so-line)",
                background: "var(--so-surface-soft)",
                color: "var(--so-accent)",
              }}
            >
              The whole toolkit
            </span>
            <h2 className="mt-4 text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
              Twelve modules. <span className="so-gradient-text">One login.</span>
            </h2>
            <p className="mt-4 text-base leading-relaxed" style={{ color: "var(--so-body)" }}>
              Everything a school office, a classroom and a family need â€” already connected, so no
              one exports anything twice.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {TAGS.map((tag) => {
              const active = selectedTag === tag;
              return (
                <button
                  key={tag}
                  onClick={() => setSelectedTag(tag)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all hover:-translate-y-0.5 ${
                    active ? "so-cta-gradient border-transparent" : ""
                  }`}
                  style={
                    !active
                      ? {
                          borderColor: "var(--so-line)",
                          background: "var(--so-surface-soft)",
                          color: "var(--so-muted)",
                        }
                      : undefined
                  }
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </motion.div>

        <div className="mt-11 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((mod, idx) => {
            const Icon = mod.icon;
            return (
              <motion.div
                key={mod.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.4, delay: Math.min(idx * 0.035, 0.35) }}
                className="so-card group flex flex-col rounded-2xl p-6 transition-all duration-300 hover:-translate-y-1"
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${mod.bgTone} ${mod.tone} transition-transform duration-300 group-hover:scale-110`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span
                    className="rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                    style={{ borderColor: "var(--so-line)", color: "var(--so-muted)" }}
                  >
                    {mod.tag}
                  </span>
                </div>

                <h3 className="mt-5 text-base font-bold tracking-tight">{mod.name}</h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--so-body)" }}>
                  {mod.description}
                </p>
              </motion.div>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <div
            className="mt-11 rounded-2xl border p-10 text-center"
            style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
          >
            <p className="text-sm font-semibold" style={{ color: "var(--so-muted)" }}>
              No modules in this category yet â€” select â€œEverythingâ€ to browse the full toolkit.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};


