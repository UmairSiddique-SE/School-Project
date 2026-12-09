import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, School, Sparkles, Crown, ShieldCheck } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import apiClient from "@/api/apiClient";

type PublicPlan = {
  id?: string;
  planKey: string;
  name: string;
  price: number;
  currency?: string;
  period: string;
  maxStudents: number;
  maxTeachers: number;
  storageMb: number;
  supportTier: string;
  features: string[];
};

const FALLBACK_PLANS: PublicPlan[] = [
  { planKey: "FREE_TRIAL", name: "Free Trial", price: 0, currency: "PKR", period: "1 day", maxStudents: 100, maxTeachers: 15, storageMb: 1024, supportTier: "Email", features: ["Up to 100 students", "Up to 15 staff", "1 campus", "Basic reports", "1-day trial"] },
  { planKey: "PROFESSIONAL", name: "Professional", price: 3000, currency: "PKR", period: "per month", maxStudents: 500, maxTeachers: 999999, storageMb: 10240, supportTier: "Email + Chat", features: ["Up to 500 students", "Unlimited staff", "Full reports", "Fee management", "School website", "Email + Chat support"] },
  { planKey: "PREMIUM", name: "Premium", price: 5000, currency: "PKR", period: "per month", maxStudents: 1000, maxTeachers: 999999, storageMb: 51200, supportTier: "Priority", features: ["Up to 1,000 students", "Unlimited staff", "All school modules", "Advanced reports", "School website", "Priority support"] },
];

export default function SchoolPlanSelection() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const suggestedPlan = searchParams.get("selected") || "";
  const [plans, setPlans] = useState<PublicPlan[]>(FALLBACK_PLANS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get<PublicPlan[]>("/public/plans")
      .then(({ data }) => {
        if (Array.isArray(data) && data.length) {
          const ordered = ["FREE_TRIAL", "PROFESSIONAL", "PREMIUM"]
            .map((key) => data.find((item) => item.planKey === key))
            .filter((item): item is PublicPlan => Boolean(item));
          if (ordered.length) setPlans(ordered);
        }
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const choosePlan = (plan: PublicPlan) => {
    sessionStorage.setItem("schoolos_registration_plan", plan.planKey);
    sessionStorage.setItem("edusphere_registration_plan", plan.planKey);
    navigate(`/register-school/form?plan=${encodeURIComponent(plan.planKey)}`);
  };

  const icons = { FREE_TRIAL: ShieldCheck, PROFESSIONAL: Sparkles, PREMIUM: Crown };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#f5f8ff] px-4 py-8 text-slate-900 sm:px-6 sm:py-12">
      <div className="pointer-events-none absolute -left-40 top-0 h-96 w-96 rounded-full bg-cyan-200/50 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 top-24 h-96 w-96 rounded-full bg-violet-200/50 blur-3xl" />
      <div className="relative mx-auto max-w-7xl">
        <button onClick={() => navigate("/")} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-500 transition hover:bg-white hover:text-blue-700">
          <ArrowLeft size={16} /> Back to SchoolOS
        </button>

        <header className="mx-auto mt-10 max-w-3xl text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-blue-700 shadow-sm"><School size={27} /></div>
          <p className="mt-5 text-xs font-black uppercase tracking-[.22em] text-blue-700">School registration</p>
          <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-6xl">Choose the right plan for your school.</h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-500 sm:text-base">Start with a one-day free trial or choose a monthly plan. Registration takes only three simple steps.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3 text-xs font-semibold text-slate-500">
            <span className="rounded-full border border-slate-200 bg-white px-4 py-2">1. School information</span>
            <span className="rounded-full border border-slate-200 bg-white px-4 py-2">2. Email verification</span>
            <span className="rounded-full border border-slate-200 bg-white px-4 py-2">3. Payment (paid plans)</span>
          </div>
        </header>

        {loading && <div className="mt-10 flex justify-center"><Loader2 className="animate-spin text-blue-600" size={28} /></div>}

        <section className="mt-12 grid items-stretch gap-5 lg:grid-cols-3">
          {plans.map((plan) => {
            const Icon = icons[plan.planKey as keyof typeof icons] || School;
            const premium = plan.planKey === "PREMIUM";
            const free = plan.planKey === "FREE_TRIAL";
            return (
              <article key={plan.planKey} className={`relative flex flex-col overflow-hidden rounded-[2rem] border bg-white shadow-[0_24px_70px_rgba(30,64,175,.08)] transition hover:-translate-y-1 hover:shadow-[0_30px_80px_rgba(30,64,175,.14)] ${premium ? "border-violet-300 ring-2 ring-violet-100" : suggestedPlan === plan.planKey ? "border-blue-300 ring-2 ring-blue-100" : "border-slate-200"}`}>
                {premium && <div className="bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2 text-center text-[10px] font-black uppercase tracking-[.2em] text-white">Best for growing schools</div>}
                <div className="flex flex-1 flex-col p-6 sm:p-8">
                  <div className={`grid h-12 w-12 place-items-center rounded-2xl ${premium ? "bg-violet-100 text-violet-700" : free ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700"}`}><Icon size={23} /></div>
                  <div className="mt-5 flex items-center justify-between gap-2"><h2 className="text-2xl font-black">{plan.name}</h2>{suggestedPlan === plan.planKey && <span className="rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-blue-700">Selected</span>}</div>
                  <p className="mt-1 min-h-10 text-sm leading-5 text-slate-500">{free ? "Try SchoolOS for one full day before choosing a paid subscription." : premium ? "More capacity and priority support for established schools." : "The essential complete school management workspace."}</p>
                  <div className="mt-6 flex items-end gap-2">
                    <span className="text-4xl font-black tracking-tight">{free ? "Free" : `PKR ${Number(plan.price).toLocaleString("en-PK")}`}</span>
                    {!free && <span className="pb-1 text-sm font-semibold text-slate-400">/ month</span>}
                  </div>
                  <p className="mt-2 text-xs font-semibold text-slate-400">{free ? "Valid for 1 day · No payment" : "Monthly subscription · Manual payment review"}</p>
                  <div className="my-6 h-px bg-slate-100" />
                  <div className="mb-3 flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>STUDENT CAPACITY</span><span>{Number(plan.maxStudents) >= 999999 ? "Unlimited" : plan.maxStudents.toLocaleString("en-PK")}</span>
                  </div>
                  <ul className="flex-1 space-y-3">
                    {plan.features.map((feature) => <li key={feature} className="flex items-start gap-2.5 text-sm text-slate-600"><Check size={16} className="mt-0.5 shrink-0 text-emerald-600" /><span>{feature}</span></li>)}
                  </ul>
                  <button onClick={() => choosePlan(plan)} className={`mt-8 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 text-sm font-black text-white shadow-lg transition hover:-translate-y-0.5 ${premium ? "bg-gradient-to-r from-violet-600 to-indigo-600 shadow-violet-600/20" : free ? "bg-gradient-to-r from-emerald-600 to-teal-600 shadow-emerald-600/15" : "bg-gradient-to-r from-blue-600 to-cyan-600 shadow-blue-600/20"}`}>
                    {free ? "Start free trial" : "Choose plan"} <ArrowRight size={17} />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
        <p className="mx-auto mt-8 max-w-3xl text-center text-xs leading-6 text-slate-500">Paid plans are activated after payment verification and Super Admin approval. Free Trial also requires school approval, but no payment.</p>
      </div>
    </main>
  );
}
