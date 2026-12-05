import React, { useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, CheckCircle2, Lock, School, ShieldCheck, Smartphone, Users } from "lucide-react";
import type { ModalType } from "./Navbar";

const PORTALS = [
  {
    id: "SUPER_ADMIN",
    label: "Super Admin",
    icon: ShieldCheck,
    scope: "Every school on the platform",
    badge: "Platform Owner",
    points: [
      "Approve or reject school registrations after payment verification",
      "Billing, plan status and subscription history per school",
      "Complete audit log of approvals and account changes",
      "One owner view across campuses and tenants",
    ],
  },
  {
    id: "SCHOOL_ADMIN",
    label: "School Admin",
    icon: School,
    scope: "One school — every module",
    badge: "Principal & Admin",
    points: [
      "Admissions, students, classes, sections and subjects",
      "Fee structures, collections, concessions and the account ledger",
      "Assign rights to every staff account individually",
      "Date-wise and class-wise reports exported to Excel or PDF",
    ],
  },
  {
    id: "TEACHER",
    label: "Teacher",
    icon: Users,
    scope: "Only their own sections and subjects",
    badge: "Faculty",
    points: [
      "Mark attendance for the class they are responsible for",
      "Enter marks for their subjects and publish homework",
      "View their own timetable and syllabus coverage",
      "Reply to messages from parents of their section",
    ],
  },
  {
    id: "STUDENT",
    label: "Student",
    icon: Smartphone,
    scope: "Their own record only",
    badge: "Learner",
    points: [
      "Timetable, homework and study material in one place",
      "Attendance history and monthly percentage",
      "Results, grades and a progress chart per subject",
      "Notices and the school calendar",
    ],
  },
  {
    id: "PARENT",
    label: "Parent",
    icon: Lock,
    scope: "Read-only, own children only",
    badge: "Guardian",
    points: [
      "Every child of the family on one login",
      "Attendance, homework and results updated daily",
      "Fee challans, payment history and receipts",
      "Direct messages with the class teacher",
    ],
  },
];

export const PortalsShowcase: React.FC<{ onOpenModal: (type: ModalType) => void }> = ({ onOpenModal }) => {
  const [active, setActive] = useState("SCHOOL_ADMIN");
  const current = PORTALS.find((p) => p.id === active) ?? PORTALS[1];
  const ActiveIcon = current.icon;

  return (
    <section id="portals" className="py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span
            className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold uppercase tracking-wider"
            style={{
              borderColor: "var(--so-line)",
              background: "var(--so-surface-soft)",
              color: "var(--so-accent)",
            }}
          >
            One software, five portals
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Every role gets its own screen — and its own rights
          </h2>
          <p className="mt-3 text-base" style={{ color: "var(--so-muted)" }}>
            Role-based access control is enforced by guards on every route, not just hidden in the menu. Five roles, five very different jobs.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-[300px_1fr]">
          <div className="flex gap-2.5 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {PORTALS.map((p) => {
              const on = p.id === active;
              const Icon = p.icon;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActive(p.id)}
                  className="flex min-w-[210px] shrink-0 items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition-all lg:min-w-0"
                  style={{
                    borderColor: on ? "var(--so-accent)" : "var(--so-line)",
                    background: on ? "var(--so-surface)" : "var(--so-surface-soft)",
                    boxShadow: on ? "var(--so-shadow)" : "none",
                  }}
                >
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                    style={{
                      background: on ? "var(--so-accent)" : "var(--so-surface)",
                      color: on ? "#04101a" : "var(--so-accent)",
                    }}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold">{p.label}</div>
                    <div className="truncate text-xs" style={{ color: "var(--so-muted)" }}>
                      {p.badge}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="so-card flex flex-col justify-between p-6 sm:p-8"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="grid h-12 w-12 place-items-center rounded-2xl"
                    style={{ background: "var(--so-surface-soft)", color: "var(--so-accent)" }}
                  >
                    <ActiveIcon className="h-6 w-6" />
                  </span>
                  <div>
                    <h3 className="text-xl font-extrabold">{current.label} Portal</h3>
                    <p className="text-sm" style={{ color: "var(--so-muted)" }}>
                      Scope: {current.scope}
                    </p>
                  </div>
                </div>
                <span
                  className="rounded-full border px-3 py-1 text-xs font-semibold"
                  style={{ borderColor: "var(--so-line)", color: "var(--so-accent)" }}
                >
                  {current.id}
                </span>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {current.points.map((pt) => (
                  <div
                    key={pt}
                    className="flex items-start gap-2.5 rounded-xl border p-3.5 text-sm"
                    style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span className="leading-snug">{pt}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t pt-5" style={{ borderColor: "var(--so-line)" }}>
              <p className="text-xs" style={{ color: "var(--so-muted)" }}>
                Isolated per schoolId · JWT + rotating refresh tokens
              </p>
              <button
                type="button"
                onClick={() => onOpenModal("login")}
                className="so-cta-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-transform hover:-translate-y-0.5"
              >
                Open {current.label} Login
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
