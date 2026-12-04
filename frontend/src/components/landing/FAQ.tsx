import React from "react";
import { Plus, Minus, HelpCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { FAQS } from "@/data/schoolosData";

export const FAQ: React.FC = () => {
  const [openIndex, setOpenIndex] = React.useState<number | null>(0);

  return (
    <section id="faq" className="border-b py-20 sm:py-28" style={{ borderColor: "var(--so-line)" }}>
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
            style={{
              borderColor: "var(--so-line)",
              background: "var(--so-surface-soft)",
              color: "var(--so-accent)",
            }}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            Before you decide
          </span>
          <h2 className="mt-4 text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
            Questions school leaders <span className="so-gradient-text">ask us first</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed" style={{ color: "var(--so-body)" }}>
            Straight answers about setup, boards, data ownership and what happens after you sign up.
          </p>
        </motion.div>

        <div className="mt-12 space-y-3.5">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.question} className="so-card overflow-hidden rounded-2xl">
                <button
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors"
                >
                  <span className="flex items-start gap-3 text-base font-bold sm:text-lg">
                    <span
                      className="mt-0.5 text-xs font-black tabular-nums"
                      style={{ color: "var(--so-accent)" }}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    {item.question}
                  </span>
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors"
                    style={{
                      borderColor: "var(--so-line)",
                      background: isOpen ? "var(--so-accent)" : "var(--so-surface-soft)",
                      color: isOpen ? "#07111f" : "var(--so-text)",
                    }}
                  >
                    {isOpen ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <p
                        className="px-6 pb-6 pl-[3.25rem] text-sm leading-relaxed sm:text-base"
                        style={{ color: "var(--so-body)" }}
                      >
                        {item.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};


