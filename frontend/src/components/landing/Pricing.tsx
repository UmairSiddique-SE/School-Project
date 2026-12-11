import React from "react";
import { CheckCircle2, Sparkles, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import type { ModalType } from "./Navbar";

interface PricingProps {
  onOpenModal: (type: ModalType) => void;
}

const FEATURES = [
  "Unlimited students",
  "Unlimited teachers and staff",
  "Complete school management modules",
  "Attendance, exams and result management",
  "Fee management and financial reports",
  "Dedicated school website and subdomain",
  "Role-based access for admins, teachers, students and parents",
  "Email and chat support",
];

export const Pricing: React.FC<PricingProps> = ({ onOpenModal }) => (
  <section id="pricing" className="border-b py-20 sm:py-28" style={{ borderColor: "var(--so-line)" }}>
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={{ duration: 0.5 }} className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-wider" style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)", color: "var(--so-accent)" }}>Straightforward school pricing</span>
        <h2 className="mt-4 text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">Everything your school needs. One clear plan.</h2>
        <p className="mt-4 text-base leading-relaxed" style={{ color: "var(--so-body)" }}>One subscription for your whole school. No per-student, per-teacher or per-parent charges.</p>
      </motion.div>

      <div className="mx-auto mt-12 max-w-2xl">
        <motion.article initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45 }} className="so-card relative flex flex-col overflow-hidden rounded-[2rem] ring-2 ring-cyan-400/40">
          <div className="bg-gradient-to-r from-blue-600 via-cyan-600 to-indigo-600 px-6 py-3 text-center text-[10px] font-black uppercase tracking-[.2em] text-white">One plan · Everything included</div>
          <div className="flex flex-1 flex-col p-7 sm:p-10">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-cyan-500/15 text-cyan-500"><Sparkles size={23} /></div>
            <h3 className="mt-5 text-2xl font-black">Professional</h3>
            <p className="mt-2 text-sm leading-6" style={{ color: "var(--so-body)" }}>A complete SchoolOS workspace for schools of every size, with unlimited student and staff accounts.</p>
            <div className="mt-6 flex items-end gap-2"><span className="text-4xl font-black tracking-tight">PKR 3,000</span><span className="pb-1 text-sm font-semibold" style={{ color: "var(--so-muted)" }}>/ month</span></div>
            <p className="mt-2 text-xs font-semibold" style={{ color: "var(--so-muted)" }}>Unlimited students · Unlimited staff · No hidden per-user fees</p>
            <div className="my-6 h-px" style={{ background: "var(--so-line)" }} />
            <ul className="grid flex-1 gap-3 sm:grid-cols-2">
              {FEATURES.map((feature) => <li key={feature} className="flex items-start gap-2.5 text-sm"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /><span style={{ color: "var(--so-body)" }}>{feature}</span></li>)}
            </ul>
            <a href="/register-school" className="mt-8 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold text-white transition-all hover:-translate-y-0.5 so-cta-gradient">
              Register your school <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </motion.article>
      </div>
      <div className="mt-8 text-center"><button onClick={() => onOpenModal("demo")} className="rounded-xl border px-5 py-3 text-sm font-semibold transition hover:opacity-80" style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}>Need help? Talk to our team</button></div>
      <p className="mx-auto mt-4 max-w-3xl text-center text-xs leading-6" style={{ color: "var(--so-muted)" }}>Payment is submitted for verification. School access is enabled after Super Admin approval.</p>
    </div>
  </section>
);
