import React from "react";
import { CheckCircle2, Sparkles, ArrowRight, Crown, Zap } from "lucide-react";
import { motion } from "framer-motion";
import type { ModalType } from "./Navbar";

interface PricingProps {
  onOpenModal: (type: ModalType) => void;
}

const PLANS = [
  {
    key: "FREE_TRIAL",
    name: "Free",
    price: "0",
    period: "first day",
    description: "Explore SchoolOS with a one-day trial before choosing a subscription.",
    limit: "Up to 20 students",
    icon: Zap,
    features: ["Core school dashboard", "Student and staff records", "Basic attendance", "One-day access", "Upgrade any time"],
    cta: "Start free trial",
    featured: false,
  },
  {
    key: "PROFESSIONAL",
    name: "Professional",
    price: "3,000",
    period: "month",
    description: "The essential complete management toolkit for growing schools.",
    limit: "Up to 500 students",
    icon: Sparkles,
    features: ["All core school modules", "Attendance, exams and results", "Fee management and reports", "School website and subdomain", "Teacher, student and parent portals", "Email support"],
    cta: "Choose Professional",
    featured: true,
  },
  {
    key: "PREMIUM",
    name: "Premium",
    price: "5,000",
    period: "month",
    description: "The full SchoolOS experience for schools that need room to scale.",
    limit: "Unlimited students",
    icon: Crown,
    features: ["Everything in Professional", "Unlimited students and staff", "Advanced reports and insights", "Priority support", "Expanded storage allowance", "Premium onboarding assistance"],
    cta: "Choose Premium",
    featured: false,
  },
];

export const Pricing: React.FC<PricingProps> = ({ onOpenModal }) => (
  <section id="pricing" className="border-b py-20 sm:py-28" style={{ borderColor: "var(--so-line)" }}>
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={{ duration: 0.5 }} className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-wider" style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)", color: "var(--so-accent)" }}>Simple, transparent pricing</span>
        <h2 className="mt-4 text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">The right plan for every school.</h2>
        <p className="mt-4 text-base leading-relaxed" style={{ color: "var(--so-body)" }}>Start with one free day, then choose the plan that fits your school's size and needs.</p>
      </motion.div>
      <div className="mx-auto mt-12 grid max-w-6xl gap-6 lg:grid-cols-3">
        {PLANS.map((plan, index) => {
          const Icon = plan.icon;
          return (
            <motion.article key={plan.key} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.35, delay: index * 0.07 }} className={`so-card relative flex flex-col overflow-hidden rounded-[2rem] ${plan.featured ? "ring-2 ring-cyan-400/50" : ""}`}>
              {plan.featured && <div className="bg-gradient-to-r from-blue-600 via-cyan-600 to-indigo-600 px-6 py-3 text-center text-[10px] font-black uppercase tracking-[.2em] text-white">Most popular</div>}
              <div className="flex flex-1 flex-col p-7">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-cyan-500/15 text-cyan-500"><Icon size={23} /></div>
                <h3 className="mt-5 text-2xl font-black">{plan.name}</h3>
                <p className="mt-2 min-h-12 text-sm leading-6" style={{ color: "var(--so-body)" }}>{plan.description}</p>
                <div className="mt-6 flex items-end gap-2"><span className="text-4xl font-black tracking-tight">{plan.price === "0" ? "Free" : `PKR ${plan.price}`}</span>{plan.price !== "0" && <span className="pb-1 text-sm font-semibold" style={{ color: "var(--so-muted)" }}>/ {plan.period}</span>}</div>
                <p className="mt-2 text-xs font-semibold" style={{ color: "var(--so-muted)" }}>{plan.limit}</p>
                <div className="my-6 h-px" style={{ background: "var(--so-line)" }} />
                <ul className="grid flex-1 content-start gap-3">
                  {plan.features.map((feature) => <li key={feature} className="flex items-start gap-2.5 text-sm"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /><span style={{ color: "var(--so-body)" }}>{feature}</span></li>)}
                </ul>
                <a href={`/register-school?plan=${plan.key}`} onClick={() => window.sessionStorage.setItem("edusphere_registration_plan", plan.key)} className={`mt-8 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold transition-all hover:-translate-y-0.5 ${plan.featured ? "text-white so-cta-gradient" : "border"}`} style={!plan.featured ? { borderColor: "var(--so-line)", color: "var(--so-text)" } : undefined}>
                  {plan.cta} <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </motion.article>
          );
        })}
      </div>
      <div className="mt-8 text-center"><button onClick={() => onOpenModal("demo")} className="rounded-xl border px-5 py-3 text-sm font-semibold transition hover:opacity-80" style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}>Need help? Talk to our team</button></div>
      <p className="mx-auto mt-4 max-w-3xl text-center text-xs leading-6" style={{ color: "var(--so-muted)" }}>Paid plans are activated after payment verification and Super Admin approval. When the free day ends, the school portal is paused until a paid plan is activated. Your school data is retained.</p>
    </div>
  </section>
);
