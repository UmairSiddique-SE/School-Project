import React from "react";
import { ArrowRight, KeyRound, MailCheck, ShieldCheck } from "lucide-react";
import type { ModalType } from "./Navbar";

const STEPS = [
  {
    n: "01",
    Icon: KeyRound,
    title: "Register your school",
    body: "School name, type, city, owner contact and your preferred portal address. One plan, PKR 3,000/month.",
  },
  {
    n: "02",
    Icon: MailCheck,
    title: "Verify with email OTP",
    body: "A 6-digit code — 30 minute validity, maximum 5 attempts, resend after 30 seconds. Then submit your payment.",
  },
  {
    n: "03",
    Icon: ShieldCheck,
    title: "Approval & activation",
    body: "A Super Admin reviews the payment, then your ERP opens at yourname.schoolos.click.",
  },
];

const GUARDS = [
  "Multi-tenant data isolated by schoolId",
  "5 roles enforced by guards on every route",
  "JWT access 15 min + rotating refresh 7 days",
  "Offline-first entry, replayed with idempotency keys",
];

export const JoinSteps: React.FC<{ onOpenModal: (type: ModalType) => void }> = ({ onOpenModal }) => {
  return (
    <section id="flow" className="py-20 sm:py-24">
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
            How to join
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Three steps from this page to your own portal
          </h2>
          <p className="mt-3 text-base" style={{ color: "var(--so-muted)" }}>
            No sales call, no yearly contract. Register, verify, pay the first month — and your school goes live.
          </p>
        </div>

        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="so-card relative overflow-hidden p-6">
              <span
                className="pointer-events-none absolute -right-2 -top-5 text-[84px] font-extrabold leading-none opacity-[0.06]"
              >
                {s.n}
              </span>
              <span
                className="relative grid h-11 w-11 place-items-center rounded-xl"
                style={{ background: "var(--so-surface-soft)", color: "var(--so-accent)" }}
              >
                <s.Icon className="h-5 w-5" />
              </span>
              <h3 className="relative mt-5 text-lg font-bold">{s.title}</h3>
              <p className="relative mt-2 text-sm leading-relaxed" style={{ color: "var(--so-muted)" }}>
                {s.body}
              </p>
            </div>
          ))}
        </div>

        <div
          className="so-card mt-8 flex flex-col items-start justify-between gap-5 p-6 sm:p-8 lg:flex-row lg:items-center"
        >
          <div>
            <p className="text-base font-extrabold">Built like a real product</p>
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
              {GUARDS.map((g) => (
                <li
                  key={g}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm"
                  style={{ color: "var(--so-muted)" }}
                >
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                  {g}
                </li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal("register")}
            className="so-cta-gradient group inline-flex shrink-0 items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold transition-transform hover:-translate-y-0.5"
          >
            Start registration
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </div>
    </section>
  );
};
