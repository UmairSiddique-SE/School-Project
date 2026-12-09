import { useCallback, useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import { CheckCircle2, Clock3, CreditCard, FileImage, Loader2, LogOut, RefreshCw, ShieldCheck, Upload, XCircle } from "lucide-react";
import { toast } from "sonner";
import apiClient from "@/api/apiClient";
import { useAuth } from "@/context/AuthContext";
import { useLocation } from "react-router-dom";
import { SCHOOL_PAYMENT_METHODS } from "@/constants/schoolPaymentMethods";
import { hasPaymentProof } from "@/utils/paymentProof";
import { uploadImage } from "@/api/media";

type Status = "PAYMENT_REQUIRED" | "APPROVAL_PENDING" | "ACTIVE";
type OnboardingData = {
  onboardingStatus: Status;
  school: { id: string; name: string; slug: string; isActive: boolean; subscription?: { plan?: string; status?: string; endDate?: string; amount?: number; currency?: string } | null };
  request?: { status?: string; reviewNotes?: string | null } | null;
  payment?: { id: string; plan: string; amount: number; method: string; reference?: string | null; screenshotUrl?: string | null; status: string; submittedAt: string; reviewedAt?: string | null } | null;
  plan?: { planKey: string; name: string; price: number; currency: string; period: string; isActive: boolean } | null;
};

export default function Onboarding() {
  const { user, login, logout, token } = useAuth();
  const location = useLocation();
  const credentials = (location.state || {}) as { loginId?: string; email?: string; password?: string; schoolSlug?: string };
  const [data, setData] = useState<OnboardingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [method, setMethod] = useState("JAZZCASH");
  const [reference, setReference] = useState("");
  const [proof, setProof] = useState("");
  const [proofName, setProofName] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiClient.get<OnboardingData>("/auth/onboarding/status");
      setData(response.data);
      if (response.data.onboardingStatus === "ACTIVE" && user && token) {
        const plan = response.data.plan?.planKey || user.plan;
        if (user.activationStatus !== "ACTIVE" || user.plan !== plan) {
          login(token, { ...user, activationStatus: "ACTIVE", plan });
        }
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Unable to load onboarding status.");
    } finally {
      setLoading(false);
    }
  }, [login, token, user]);

  useEffect(() => { void load(); }, [load]);

  const handleProof = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid payment screenshot image.");
      return;
    }
    setUploadingProof(true);
    try {
      const uploaded = await uploadImage(file, "payment-proof");
      setProof(uploaded.url);
      setProofName(file.name);
      toast.success("Payment screenshot uploaded securely.");
    } catch (error: any) {
      setProof("");
      setProofName("");
      toast.error(error?.response?.data?.message || error?.message || "Unable to upload payment screenshot.");
    } finally {
      setUploadingProof(false);
      event.target.value = "";
    }
  };

  const submitPayment = async () => {
    if (!data?.school.id || !data.plan || Number(data.plan.price) <= 0) return;
    if (!hasPaymentProof(reference, proof)) {
      toast.error("Enter a transaction ID or attach a payment screenshot.");
      return;
    }
    setSubmitting(true);
    try {
      const submission = await apiClient.post("/auth/onboarding-payment", {
        schoolId: data.school.id,
        plan: data.plan.planKey,
        amount: data.plan.price,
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

  useEffect(() => {
    if (data?.onboardingStatus !== "ACTIVE" || !data.school.slug) return;
    const redirectTimer = window.setTimeout(() => {
      window.location.assign(`https://${data.school.slug}.schoolos.click/`);
    }, 1800);
    return () => window.clearTimeout(redirectTimer);
  }, [data?.onboardingStatus, data?.school.slug]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white"><Loader2 className="animate-spin" /></div>;
  }

  if (!data) return null;

  const paymentPending = data.payment?.status === "PENDING";
  const paymentRejected = data.payment?.status === "REJECTED";
  const isFreeTrial = Number(data.plan?.price || 0) === 0;
  const active = data.onboardingStatus === "ACTIVE";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 px-4 py-8 text-white sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-cyan-300">SchoolOS onboarding</p>
            <h1 className="mt-1 text-3xl font-black tracking-tight">{data.school.name}</h1>
            <a href={`https://${data.school.slug}.schoolos.click/`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-cyan-300 underline-offset-4 hover:underline">https://{data.school.slug}.schoolos.click</a>
          </div>
          <button onClick={logout} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold hover:bg-white/10"><LogOut size={16} /> Sign out</button>
        </div>

        {credentials.loginId && <div className="mb-6 rounded-2xl border border-cyan-400/20 bg-cyan-400/10 p-5"><div className="flex items-center gap-2 text-sm font-black text-cyan-200"><ShieldCheck size={17} /> Your school login details</div><div className="mt-3 grid gap-3 sm:grid-cols-2"><div><p className="text-xs text-slate-400">Login ID / Username</p><p className="mt-1 break-all font-mono font-bold text-white">{credentials.loginId}</p></div><div><p className="text-xs text-slate-400">Registered email</p><p className="mt-1 break-all font-semibold text-white">{credentials.email || user?.email}</p></div>{credentials.password && <div className="sm:col-span-2"><p className="text-xs text-slate-400">Password you created</p><p className="mt-1 break-all font-mono font-bold text-white">{credentials.password}</p><p className="mt-2 text-xs text-amber-200">Save these details now. For security, SchoolOS will not email your password.</p></div>}</div></div>}

        <div className="grid gap-4 sm:grid-cols-3 mb-6">
          {[
            ["1", "School information", true],
            ["2", "Email verified", true],
            ["3", isFreeTrial ? "Approval" : "Payment", isFreeTrial || !!data.payment],
          ].map(([number, label, done]) => (
            <div key={String(number)} className={`rounded-2xl border p-4 ${done ? "border-emerald-400/30 bg-emerald-400/10" : "border-white/10 bg-white/5"}`}>
              <div className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-sm font-black">{done ? <CheckCircle2 size={18} /> : number}</span><span className="font-semibold">{label}</span></div>
            </div>
          ))}
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          {active && (
            <div className="text-center py-8">
              <CheckCircle2 className="mx-auto text-emerald-400" size={56} />
              <h2 className="mt-5 text-2xl font-black">School approved</h2>
              <p className="mt-2 text-slate-300">Your school is approved. Opening your school website now…</p>
              <button onClick={() => window.location.assign(`https://${data.school.slug}.schoolos.click/`)} className="mt-6 rounded-xl bg-cyan-500 px-6 py-3 font-bold text-slate-950">Open School Website</button>
            </div>
          )}

          {!active && isFreeTrial && (
            <div className="text-center py-8">
              <Clock3 className="mx-auto text-amber-300" size={56} />
              <h2 className="mt-5 text-2xl font-black">Waiting for Super Admin approval</h2>
              <p className="mx-auto mt-2 max-w-xl text-slate-300">Your Free Trial does not require payment. Once Super Admin approves the school, your 1-day trial starts and the dashboard unlocks.</p>
              <button onClick={() => void load()} className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-5 py-3 font-bold"><RefreshCw size={17} /> Check status</button>
            </div>
          )}

          {!active && !isFreeTrial && paymentPending && (
            <div className="text-center py-8">
              <Clock3 className="mx-auto text-amber-300" size={56} />
              <h2 className="mt-5 text-2xl font-black">Payment under review</h2>
              <p className="mx-auto mt-2 max-w-xl text-slate-300">Your payment proof has been submitted. You can still sign in, but the school modules remain locked until Super Admin approval.</p>
              <div className="mx-auto mt-6 max-w-md rounded-2xl border border-white/10 bg-black/20 p-5 text-left text-sm">
                <div className="flex justify-between"><span className="text-slate-400">Plan</span><strong>{data.plan?.name}</strong></div>
                <div className="mt-2 flex justify-between"><span className="text-slate-400">Amount</span><strong>{data.plan?.currency} {data.plan?.price}</strong></div>
                <div className="mt-2 flex justify-between"><span className="text-slate-400">Method</span><strong>{data.payment?.method}</strong></div>
                <div className="mt-2 flex justify-between"><span className="text-slate-400">Reference</span><strong>{data.payment?.reference || "—"}</strong></div>
              </div>
              <button onClick={() => void load()} className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-5 py-3 font-bold"><RefreshCw size={17} /> Check approval</button>
            </div>
          )}

          {!active && !isFreeTrial && !paymentPending && (
            <>
              <div className="mb-7 flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-300"><CreditCard /></div>
                <div><h2 className="text-2xl font-black">Complete payment</h2><p className="mt-1 text-sm text-slate-400">Submit your payment proof. Super Admin approval will unlock your school portal.</p></div>
              </div>

              <div className="mb-6 rounded-2xl border border-white/10 bg-black/20 p-5">
                <div className="flex justify-between gap-4"><span className="text-slate-400">Selected plan</span><strong>{data.plan?.name}</strong></div>
                <div className="mt-2 flex justify-between gap-4"><span className="text-slate-400">Price</span><strong>{data.plan?.currency} {data.plan?.price} / month</strong></div>
                {paymentRejected && <p className="mt-3 flex items-center gap-2 text-sm text-red-300"><XCircle size={16} /> Previous payment was rejected. You can submit a new proof.</p>}
              </div>

              <div className="mb-5 rounded-2xl border border-cyan-400/20 bg-cyan-400/5 p-5">
                <p className="text-sm font-bold text-cyan-200">Pay with JazzCash / Raast</p>
                <div className="mt-4 grid gap-5 sm:grid-cols-[220px_1fr] sm:items-center">
                  <div className="rounded-2xl bg-white p-3">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=12&data=${encodeURIComponent("000201010211260600020528760032188c5c2da674417ab1aced94a255188e0108WMBLPKKA0224PK37JCMA0010101016767262520450455802PK5910HAFIZ Shop6007Sahiwal530358662460214+92-101676726206110301676726207099844373286304E19D")}`}
                      alt="JazzCash Raast payment QR for HAFIZ Shop"
                      className="mx-auto aspect-square w-full max-w-[196px] object-contain"
                      loading="eager"
                    />
                  </div>
                  <div className="space-y-2 text-sm text-slate-200">
                    <p className="font-bold text-white">HAFIZ Shop · JazzCash / Raast</p>
                    <p className="text-xs text-slate-400">Scan this QR using your JazzCash or Raast-enabled banking app.</p>
                    <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Till ID</p>
                      <p className="mt-1 text-2xl font-black tracking-[0.18em] text-cyan-200">984437328</p>
                    </div>
                    <p className="text-xs leading-5 text-amber-200">Confirm the recipient name and amount in your payment app before sending. Enter your transaction reference below after payment.</p>
                  </div>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <label className="text-sm font-semibold">Payment method<select value={method} onChange={(e) => setMethod(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none">{SCHOOL_PAYMENT_METHODS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                <label className="text-sm font-semibold">Reference / transaction ID <span className="text-xs font-normal text-slate-400">(optional if screenshot attached)</span><input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. TXN123456" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none placeholder:text-slate-500" /></label>
              </div>

              <label className="mt-5 block rounded-2xl border border-dashed border-white/15 bg-black/10 p-5 text-center cursor-pointer hover:bg-white/5">
                {uploadingProof ? <Loader2 className="mx-auto animate-spin text-cyan-300" /> : <Upload className="mx-auto text-cyan-300" />}
                <span className="mt-2 block font-semibold">{uploadingProof ? "Uploading and optimizing screenshot…" : "Upload payment screenshot (optional if reference entered)"}</span>
                <span className="mt-1 block text-xs text-slate-500">JPG, PNG, WEBP and supported image formats · large screenshots are optimized automatically</span>
                <input type="file" accept="image/*" disabled={uploadingProof} onChange={handleProof} className="hidden" />
                {proofName && <span className="mt-3 flex items-center justify-center gap-2 text-sm text-emerald-300"><FileImage size={15} /> {proofName}</span>}
              </label>

              <button disabled={submitting} onClick={() => void submitPayment()} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 px-5 py-3.5 font-black text-slate-950 disabled:opacity-60"><ShieldCheck size={18} /> {submitting ? <><Loader2 className="animate-spin" size={18} /> Submitting...</> : "Submit payment proof"}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
