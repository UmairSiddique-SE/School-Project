import React from "react";
import { CheckCircle2, Sparkles, ArrowRight, Crown, ShieldCheck } from "lucide-react";
import { motion } from "framer-motion";
import type { ModalType } from "./Navbar";

interface PricingProps {
  onOpenModal: (type: ModalType) => void;
}

const PLANS = [
  {
    key: "FREE_TRIAL", name: "Free Trial", price: "Free", period: "1 day",
    description: "Explore SchoolOS before choosing a monthly subscription.",
    capacity: "100 students", staff: "15 staff",
    features: ["100 students", "15 staff", "1 campus", "Basic reports", "No payment required"],
    icon: ShieldCheck, tone: "emerald",
  },
  {
    key: "PROFESSIONAL", name: "Professional", price: "PKR 3,000", period: "/ month",
    description: "Everything a growing school needs for daily operations.",
    capacity: "500 students", staff: "Unlimited staff",
    features: ["Up to 500 students", "Unlimited staff", "Full reports", "Fee management", "School website", "Email + Chat support"],
    icon: Sparkles, tone: "blue",
  },
  {
    key: "PREMIUM", name: "Premium", price: "PKR 5,000", period: "/ month",
    description: "Unlimited student capacity, all modules and priority support.",
    capacity: "Unlimited students", staff: "Unlimited staff",
    features: ["Unlimited students", "Unlimited staff", "All school modules", "Advanced reports", "School website", "Priority support"],
    icon: Crown, tone: "violet",
    popular: true,
  },
];

export const Pricing: React.FC<PricingProps> = ({ onOpenModal }) => (
  <section id="pricing" className="border-b py-20 sm:py-28" style={{ borderColor: "var(--so-line)" }}>
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={{ duration: 0.5 }} className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-wider" style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)", color: "var(--so-accent)" }}>Simple school pricing</span>
        <h2 className="mt-4 text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">Choose a plan that grows with your school.</h2>
        <p className="mt-4 text-base leading-relaxed" style={{ color: "var(--so-body)" }}>Start free for one day, or choose a monthly plan with clear student limits and no hidden per-login charges.</p>
      </motion.div>

      <div className="mt-12 grid items-stretch gap-5 lg:grid-cols-3">
        {PLANS.map((plan, index) => {
          const Icon = plan.icon;
          const tone = plan.tone === "emerald" ? "emerald" : plan.tone === "violet" ? "violet" : "cyan";
          return (
            <motion.article key={plan.key} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.4, delay: index * 0.08 }} className={`so-card relative flex flex-col overflow-hidden rounded-[2rem] ${plan.popular ? "ring-2 ring-violet-400/60" : ""}`}>
              {plan.popular && <div className="bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2 text-center text-[10px] font-black uppercase tracking-[.2em] text-white">Best value</div>}
              <div className="flex flex-1 flex-col p-7 sm:p-8">
                <div className={`grid h-12 w-12 place-items-center rounded-2xl ${tone === "emerald" ? "bg-emerald-500/15 text-emerald-400" : tone === "violet" ? "bg-violet-500/15 text-violet-400" : "bg-cyan-500/15 text-cyan-400"}`}><Icon size={23} /></div>
                <h3 className="mt-5 text-2xl font-black">{plan.name}</h3>
                <p className="mt-2 min-h-12 text-sm leading-6" style={{ color: "var(--so-body)" }}>{plan.description}</p>
                <div className="mt-6 flex items-end gap-2"><span className="text-4xl font-black tracking-tight">{plan.price}</span><span className="pb-1 text-sm font-semibold" style={{ color: "var(--so-muted)" }}>{plan.period}</span></div>
                <p className="mt-2 text-xs font-semibold" style={{ color: "var(--so-muted)" }}>{plan.capacity} · {plan.staff}</p>
                <div className="my-6 h-px" style={{ background: "var(--so-line)" }} />
                <ul className="flex-1 space-y-3">
                  {plan.features.map((feature) => <li key={feature} className="flex items-start gap-2.5 text-sm"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /><span style={{ color: "var(--so-body)" }}>{feature}</span></li>)}
                </ul>
                <a href={`/register-school/plans?selected=${plan.key}`} className={`mt-8 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold text-white transition-all hover:-translate-y-0.5 ${plan.popular ? "bg-gradient-to-r from-violet-600 to-indigo-600" : tone === "emerald" ? "bg-gradient-to-r from-emerald-600 to-teal-600" : "so-cta-gradient"}`}>
                  {plan.key === "FREE_TRIAL" ? "Start free trial" : "Choose plan"} <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </motion.article>
          );
        })}
      </div>
      <div className="mt-8 text-center"><button onClick={() => onOpenModal("demo")} className="rounded-xl border px-5 py-3 text-sm font-semibold transition hover:opacity-80" style={{ borderColor: "var(--so-line)", background: "var(--so-surface-soft)" }}>Need help choosing? Talk to our team</button></div>
      <p className="mx-auto mt-4 max-w-3xl text-center text-xs leading-6" style={{ color: "var(--so-muted)" }}>Paid subscriptions require payment verification and Super Admin approval. Free Trial requires school approval but no payment.</p>
    </div>
  </section>
);
