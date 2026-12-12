import { useCallback, useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  CreditCard,
  FileImage,
  Loader2,
  LogOut,
  ShieldCheck,
  Sparkles,
  Upload,
  XCircle,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import apiClient from "@/api/apiClient";
import { uploadImage } from "@/api/media";
import { SchoolOnboardingStepper } from "@/components/SchoolOnboardingStepper";
import { SchoolPreparingCard } from "@/components/SchoolPreparingCard";
import ThemeToggle from "@/components/ThemeToggle";
import { SCHOOL_PAYMENT_METHODS } from "@/constants/schoolPaymentMethods";
import { useAuth } from "@/context/AuthContext";
import { hasPaymentProof } from "@/utils/paymentProof";

type Status = "PAYMENT_REQUIRED" | "APPROVAL_PENDING" | "ACTIVE";
type OnboardingData = {
  onboardingStatus: Status;
  school: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
    subscription?: {
      plan?: string;
      status?: string;
      endDate?: string;
      amount?: number;
      currency?: string;
    } | null;
  };
  request?: { status?: string; reviewNotes?: string | null } | null;
  payment?: {
    id: string;
    plan: string;
    amount: number;
    method: string;
    reference?: string | null;
    screenshotUrl?: string | null;
    status: string;
    submittedAt: string;
    reviewedAt?: string | null;
  } | null;
  plan?: {
    planKey: string;
    name: string;
    price: number;
    currency: string;
    period: string;
    isActive: boolean;
  } | null;
  supportWhatsapp?: string;
  paymentDetails?: Record<string, string>;
};

function buildWhatsappUrl(rawNumber: string | undefined, message: string): string {
  const digits = String(rawNumber || "").replace(/\D/g, "");
  const normalized = digits.startsWith("0") && digits.length >= 10 ? `92${digits.slice(1)}` : digits;
  return normalized
    ? `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
}

const MAX_PROOF_BYTES = 1_800_000;

export default function Onboarding() {
  const { user, login, logout, token } = useAuth();
  const location = useLocation();
  const credentials = (location.state || {}) as { loginId?: string; email?: string; password?: string; schoolSlug?: string };
  const [data, setData] = useState<OnboardingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [method, setMethod] = useState("JAZZCASH");
  const [reference, setReference] = useState("");
  const [proof, setProof] = useState("");
  const [proofName, setProofName] = useState("");
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [availablePlans, setAvailablePlans] = useState<Array<{ planKey: string; name: string; price: number; currency: string; period: string }>>([]);
  const [selectedPlanKey, setSelectedPlanKey] = useState("PROFESSIONAL");

  const load = useCallback(
    async (silent = false) => {
      if (silent) setRefreshingStatus(true);
      else setLoading(true);
      try {
        const response = await apiClient.get<OnboardingData>("/auth/onboarding/status");
        setData(response.data);
        setLoadError("");
        if (response.data.onboardingStatus === "ACTIVE" && user && token) {
          const plan = response.data.plan?.planKey || user.plan;
          if (user.activationStatus !== "ACTIVE" || user.plan !== plan) {
            login(token, { ...user, activationStatus: "ACTIVE", plan });
          }
        }
      } catch (error: any) {
        if (!silent) {
          const message = error?.response?.data?.message || "Unable to load onboarding status. Please try again.";
          setLoadError(message);
          toast.error(message);
        }
      } finally {
        if (silent) setRefreshingStatus(false);
        else setLoading(false);
      }
    },
    [login, token, user],
  );

  useEffect(() => {
    void load();
    apiClient.get("/public/plans").then((response) => {
      const plans = Array.isArray(response.data) ? response.data : [];
      setAvailablePlans(plans.filter((plan: any) => ["PROFESSIONAL", "PREMIUM"].includes(plan.planKey)));
    }).catch(() => setAvailablePlans([
      { planKey: "PROFESSIONAL", name: "Professional", price: 3000, currency: "PKR", period: "per month" },
      { planKey: "PREMIUM", name: "Premium", price: 5000, currency: "PKR", period: "per month" },
    ]));
  }, [load]);

  const handleProof = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid payment screenshot image.");
      return;
    }
    if (file.size > MAX_PROOF_BYTES) {
      toast.error("Payment screenshot must be 1.8 MB or smaller.");
      return;
    }
    try {
      const uploaded = await uploadImage(file, "payment-proof");
      setProof(uploaded.url);
      setProofName(file.name);
      toast.success("Payment screenshot uploaded securely.");
    } catch (error: any) {
      setProof("");
      setProofName("");
      toast.error(error?.message || "Unable to upload payment screenshot.");
    }
  };

  const paidPlan = availablePlans.find((plan) => plan.planKey === selectedPlanKey) || availablePlans[0];

  const submitPayment = async () => {
    if (!data?.school.id || !paidPlan || Number(paidPlan.price) <= 0) return;
    if (!hasPaymentProof(reference, proof)) {
      toast.error("Enter a transaction ID or attach a payment screenshot.");
      return;
    }
    setSubmitting(true);
    try {
      const submission = await apiClient.post("/auth/onboarding-payment", {
        schoolId: data.school.id,
        plan: paidPlan.planKey,
        amount: paidPlan.price,
        method,
        reference: reference.trim(),
        screenshotUrl: proof || undefined,
      });
      toast.success(submission.data?.confirmationEmailSent ? "Payment submitted successfully. Confirmation email sent; waiting for Super Admin approval." : "Payment submitted successfully. Waiting for Super Admin approval. Email confirmation could not be sent right now.");
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Unable to submit payment proof.");
    } finally {
      setSubmitting(false);
    }
  };

  const paymentPending = data?.payment?.status === "PENDING";
  const paymentRejected = data?.payment?.status === "REJECTED";
  const paymentPrefix = method === "JAZZCASH" ? "payment.jazzcash" : method === "EASYPAISA" ? "payment.easypaisa" : "payment.bank";
  const paymentDetails = data?.paymentDetails || {};
  const paymentQrUrl = paymentDetails[`${paymentPrefix}QrUrl`] || "";
  const isFreeTrial = Number(data?.plan?.price || 0) === 0;
  const active = data?.onboardingStatus === "ACTIVE";
  const trialExpired = Boolean(data && !active && (data.school.subscription?.status === "EXPIRED" || (data.school.subscription?.status === "ACTIVE" && data.school.subscription.endDate && new Date(data.school.subscription.endDate).getTime() <= Date.now())));
  const waitingForActivation = Boolean(data && !active && ((isFreeTrial && !trialExpired) || paymentPending));
  const whatsappApprovalUrl = data
    ? buildWhatsappUrl(
        data.supportWhatsapp,
        `New school registered on SchoolOS — Waiting for approval!\nSchool: ${data.school.name}\nPortal: https://${encodeURIComponent(data.school.slug)}.schoolos.click/login\nPlan: ${data.plan?.name || "Professional"} (${data.plan?.currency || "PKR"} ${data.plan?.price ?? 3000})\nStatus: Waiting for Super Admin approval`,
      )
    : undefined;

  useEffect(() => {
    if (!waitingForActivation) return;
    const timer = window.setInterval(() => {
      void load(true);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [waitingForActivation, load]);

  if (loading && !data) {
    return (
      <SchoolPreparingCard
        fullScreen
        schoolName={user?.schoolName || undefined}
        description="Your school's database and workspace are being checked. This takes just a moment — this page refreshes by itself."
        autoRefreshNote="Connecting to your school workspace..."
      />
    );
  }

  if (!data) {
    return (
      <div className="school-registration-page flex min-h-screen items-center justify-center px-4 py-10 text-slate-900 dark:text-white">
        <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white/95 p-8 text-center shadow-xl dark:border-white/10 dark:bg-slate-950/90">
          <XCircle className="mx-auto text-rose-500" size={38} />
          <h1 className="mt-4 text-xl font-black text-[#102b73] dark:text-white">Unable to load your onboarding</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{loadError || "Your school registration is saved. Please retry to load the payment and approval status."}</p>
          <button type="button" onClick={() => void load()} disabled={loading} className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 text-sm font-bold text-white disabled:opacity-60">
            {loading && <Loader2 className="animate-spin" size={16} />}
            Try again
          </button>
        </div>
      </div>
    );
  }

  const currentFlowStep = active || waitingForActivation ? 4 : 3;

  return (
    <div className="school-registration-page relative isolate min-h-screen w-full overflow-x-clip text-slate-900 dark:text-white">
      <div className="school-reg-sky absolute inset-0 -z-20" />
      <div className="school-reg-orb school-reg-orb-one absolute -left-20 top-20 -z-10 h-72 w-72 rounded-full bg-cyan-300/25 blur-3xl" />
      <div className="school-reg-orb school-reg-orb-two absolute right-0 top-0 -z-10 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl" />

      <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 py-5 sm:px-8">
        {/* Header matching RegisterSchoolPremium */}
        <header className="school-reg-header flex items-center justify-between py-2">
          <Link to="/" className="flex items-center gap-3">
            <span className="schoolos-brand-mark grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white shadow-lg shadow-blue-500/25">
              <Sparkles size={20} />
            </span>
            <span className="leading-none">
              <span className="block text-[22px] font-black tracking-[-.04em] text-[#102b73] dark:text-white">
                School<span className="text-blue-600">OS</span>
              </span>
              <span className="mt-1 block text-[9px] font-black uppercase tracking-[.3em] text-slate-500 dark:text-slate-400">
                School ERP
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-4 py-2 text-xs font-black text-[#12347f] shadow-sm transition hover:bg-white dark:border-white/10 dark:bg-white/[.08] dark:text-white dark:hover:bg-white/[.14]"
            >
              <LogOut size={14} />
              Sign out
            </button>
          </div>
        </header>

        <main className="my-auto py-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="school-reg-card mx-auto w-full max-w-3xl overflow-hidden rounded-[28px] border bg-white/95 shadow-[0_30px_80px_rgba(30,64,175,.14)] backdrop-blur-xl dark:bg-slate-950/90"
          >
            {/* Card header */}
            <div className="school-reg-card-header flex flex-wrap items-center justify-between gap-4 border-b px-6 py-5 sm:px-8">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[.2em] text-cyan-600 dark:text-cyan-400">
                  SchoolOS Onboarding
                </p>
                <h1 className="!mt-1 !text-xl !leading-tight font-black text-[#102b73] dark:text-white sm:!text-2xl">
                  {data.school.name}
                </h1>
                <a
                  href={`https://${encodeURIComponent(data.school.slug)}.schoolos.click/login`}
                  className="mt-1 inline-block text-xs font-bold text-blue-600 underline-offset-4 hover:underline dark:text-cyan-300"
                >
                  {`https://${data.school.slug}.schoolos.click/login`}
                </a>
              </div>

              <div className="inline-flex items-center gap-2 rounded-2xl border border-cyan-200/80 bg-cyan-50 px-3.5 py-2 text-xs dark:border-cyan-400/20 dark:bg-cyan-400/10">
                <BadgeCheck size={16} className="text-cyan-600 dark:text-cyan-400" />
                <span className="font-bold text-[#12347f] dark:text-slate-100">
                  {data.plan?.name || "Professional"} · {data.plan?.currency || "PKR"}{" "}
                  {Number(data.plan?.price ?? 3000).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Card body */}
            <div className="school-reg-card-body px-6 py-6 sm:px-8 sm:py-7">
              <SchoolOnboardingStepper currentStep={currentFlowStep} />

              {credentials.loginId && (
                <div className="mb-6 rounded-2xl border border-cyan-200 bg-cyan-50/70 p-4 dark:border-cyan-400/20 dark:bg-cyan-400/10">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                    <ShieldCheck size={15} /> Your school login details
                  </div>
                  <div className="mt-2.5 grid gap-3 text-xs sm:grid-cols-2">
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Login ID / Username</p>
                      <p className="mt-0.5 break-all font-mono font-bold text-[#102b73] dark:text-white">{credentials.loginId}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Registered email</p>
                      <p className="mt-0.5 break-all font-semibold text-[#102b73] dark:text-white">{credentials.email || user?.email}</p>
                    </div>
                  </div>
                </div>
              )}

              <AnimatePresence mode="wait">
                {active && (
                  <motion.div
                    key="step-active"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.25 }}
                    className="py-6 text-center"
                  >
                    <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 size={34} />
                    </div>
                    <h2 className="mt-4 text-2xl font-black text-[#102b73] dark:text-white">
                      School approved &amp; ready!
                    </h2>
                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-300">
                      Your subscription is active. Open your school dashboard to finish setting up classes, teachers, and students.
                    </p>
                    <button
                      type="button"
                      onClick={() => window.location.assign(`https://${encodeURIComponent(data.school.slug)}.schoolos.click/dashboard`)}
                      className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 px-7 py-3.5 text-sm font-black text-white shadow-lg shadow-blue-600/25 transition hover:brightness-110"
                    >
                      <span>Open School Dashboard</span>
                      <ArrowRight size={16} />
                    </button>
                  </motion.div>
                )}

                {!active && isFreeTrial && !trialExpired && (
                  <motion.div
                    key="step-trial-wait"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.25 }}
                  >
                    <SchoolPreparingCard
                      schoolName={data.school.name}
                      statusBadge="New school registered · Waiting for approval"
                      description="Your school's workspace is registered and awaiting Super Admin approval. This page refreshes by itself — or notify Super Admin on WhatsApp for faster activation."
                      autoRefreshNote="Auto-refreshing every 15 seconds"
                      onRefresh={() => void load(true)}
                      refreshing={refreshingStatus}
                      loginHref={`https://${encodeURIComponent(data.school.slug)}.schoolos.click/login`}
                      loginLabel="School login link"
                      whatsappHref={whatsappApprovalUrl}
                      whatsappLabel="Notify on WhatsApp"
                    />
                  </motion.div>
                )}

                {!active && paymentPending && (!isFreeTrial || trialExpired) && (
                  <motion.div
                    key="step-payment-wait"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.25 }}
                  >
                    <SchoolPreparingCard
                      schoolName={data.school.name}
                      statusBadge="New school registered · Waiting for approval"
                      description="Your payment proof has been received and your school is waiting for Super Admin approval. This page refreshes by itself — or send your details on WhatsApp for faster approval."
                      autoRefreshNote="Auto-refreshing every 15 seconds"
                      onRefresh={() => void load(true)}
                      refreshing={refreshingStatus}
                      loginHref={`https://${encodeURIComponent(data.school.slug)}.schoolos.click/login`}
                      loginLabel="School login link"
                      whatsappHref={whatsappApprovalUrl}
                      whatsappLabel="Send on WhatsApp"
                      details={[
                        { label: "Plan", value: data.plan?.name || "Professional" },
                        { label: "Amount", value: `${data.plan?.currency || "PKR"} ${data.plan?.price ?? 3000}` },
                        { label: "Method", value: data.payment?.method || "—" },
                        { label: "Reference", value: data.payment?.reference || "Screenshot attached" },
                      ]}
                    />
                  </motion.div>
                )}

                {!active && (!isFreeTrial || trialExpired) && !paymentPending && (
                  <motion.div
                    key="step-payment-form"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-5"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cyan-100 text-cyan-600 dark:bg-cyan-400/15 dark:text-cyan-300">
                        <CreditCard size={21} />
                      </div>
                      <div>
                        <h2 className="text-lg font-black text-[#102b73] dark:text-white">
                          {trialExpired ? "Your free day has ended" : "Complete payment"}
                        </h2>
                        <p className="mt-0.5 text-xs leading-5 text-slate-600 dark:text-slate-400">
                          {trialExpired ? "Choose Professional or Premium to reactivate your school. Your existing school data remains محفوظ and will be available again after approval." : "Submit your transaction ID or payment screenshot. Super Admin approval unlocks your full school portal."}
                        </p>
                      </div>
                    </div>

                    {paymentRejected && (
                      <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                        <XCircle size={16} className="shrink-0" />
                        <span>Previous payment was rejected. Please submit a new valid payment proof.</span>
                      </div>
                    )}

                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">Select subscription plan</span>
                      <select value={selectedPlanKey} onChange={(e) => setSelectedPlanKey(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-cyan-400 dark:border-white/10 dark:bg-[#0f1d30] dark:text-white">
                        {availablePlans.map((plan) => <option key={plan.planKey} value={plan.planKey}>{plan.name} — {plan.currency} {Number(plan.price).toLocaleString()} / month</option>)}
                      </select>
                    </label>
                    <div className="rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm font-bold text-[#12347f] dark:border-cyan-400/20 dark:bg-cyan-400/10 dark:text-white">
                      Amount due: {paidPlan?.currency || "PKR"} {Number(paidPlan?.price || 0).toLocaleString()}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">
                          Payment method
                        </span>
                        <select
                          value={method}
                          onChange={(e) => setMethod(e.target.value)}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-400/10 dark:border-white/10 dark:bg-[#0f1d30] dark:text-white"
                        >
                          {SCHOOL_PAYMENT_METHODS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">
                          Reference / transaction ID{" "}
                          <span className="font-normal text-slate-400">(optional if screenshot attached)</span>
                        </span>
                        <input
                          value={reference}
                          onChange={(e) => setReference(e.target.value)}
                          placeholder="e.g. TXN123456"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-400/10 dark:border-white/10 dark:bg-[#0f1d30] dark:text-white"
                        />
                      </label>
                    </div>

                    <section className="rounded-2xl border border-cyan-200 bg-cyan-50/70 p-4 dark:border-cyan-400/20 dark:bg-cyan-400/10">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-black text-[#102b73] dark:text-white">Pay via {method === "JAZZCASH" ? "JazzCash" : method === "EASYPAISA" ? "Easypaisa" : "Bank Transfer"}</h3>
                        <span className="rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-bold text-cyan-700 dark:bg-white/10 dark:text-cyan-300">Official SchoolOS payment details</span>
                      </div>
                      {paymentQrUrl ? (
                        <a href={paymentQrUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex max-w-full justify-center rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10">
                          <img src={paymentQrUrl} alt={`${method} payment QR code`} className="max-h-64 max-w-full object-contain" />
                        </a>
                      ) : (
                        <p className="mt-3 rounded-xl border border-amber-300/70 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
                          QR code has not been configured yet. Please contact SchoolOS support before making a payment.
                        </p>
                      )}
                      <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                        {(method === "JAZZCASH" || method === "EASYPAISA") ? (
                          <>
                            <div><p className="text-slate-500 dark:text-slate-400">Account name</p><p className="mt-0.5 break-words font-bold text-[#102b73] dark:text-white">{paymentDetails[`${paymentPrefix}AccountName`] || "Not configured"}</p></div>
                            <div><p className="text-slate-500 dark:text-slate-400">Wallet number</p><p className="mt-0.5 break-all font-bold text-[#102b73] dark:text-white">{paymentDetails[`${paymentPrefix}AccountNumber`] || "Not configured"}</p></div>
                          </>
                        ) : (
                          <>
                            <div><p className="text-slate-500 dark:text-slate-400">Bank</p><p className="mt-0.5 break-words font-bold text-[#102b73] dark:text-white">{paymentDetails["payment.bankName"] || "Not configured"}</p></div>
                            <div><p className="text-slate-500 dark:text-slate-400">Account title</p><p className="mt-0.5 break-words font-bold text-[#102b73] dark:text-white">{paymentDetails["payment.bankAccountTitle"] || "Not configured"}</p></div>
                            <div className="sm:col-span-2"><p className="text-slate-500 dark:text-slate-400">Account number / IBAN</p><p className="mt-0.5 break-all font-bold text-[#102b73] dark:text-white">{paymentDetails["payment.bankAccountNumber"] || "Not configured"}</p></div>
                          </>
                        )}
                      </div>
                    </section>

                    <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-6 text-center transition hover:border-cyan-400 dark:border-white/15 dark:bg-black/20 dark:hover:border-cyan-400/50">
                      <Upload className="mx-auto text-cyan-600 dark:text-cyan-400" size={24} />
                      <span className="mt-2 block text-sm font-bold text-slate-800 dark:text-white">
                        Upload payment screenshot{" "}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          (optional if reference entered)
                        </span>
                      </span>
                      <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                        PNG or JPG, up to 1.8 MB · securely stored
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg"
                        onChange={handleProof}
                        className="hidden"
                      />
                      {proofName && (
                        <span className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          <FileImage size={14} /> {proofName}
                        </span>
                      )}
                    </label>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void submitPayment()}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 px-5 text-sm font-black text-white shadow-lg shadow-blue-600/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <ShieldCheck size={18} />
                      {submitting ? (
                        <>
                          <Loader2 className="animate-spin" size={18} /> Submitting...
                        </>
                      ) : (
                        "Submit payment proof"
                      )}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </main>
      </div>
    </div>
  );
}
