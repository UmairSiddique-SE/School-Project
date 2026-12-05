import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, ShieldCheck, Calendar, Star, Upload, X, CreditCard, ReceiptText } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '@/api/apiClient';
import { useAuth } from '@/context/AuthContext';
import { SCHOOL_PAYMENT_METHODS } from '@/constants/schoolPaymentMethods';
import { hasPaymentProof } from '@/utils/paymentProof';
import { uploadImage } from '@/api/media';

export default function Subscription() {
  const { user } = useAuth();
  const [activePlan, setActivePlan] = useState(user?.plan || 'PROFESSIONAL');
  const [plans, setPlans] = useState<any[]>([]);
  const [proof, setProof] = useState('');
  const [proofName, setProofName] = useState('');
  const [proofBusy, setProofBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [method, setMethod] = useState('BANK_TRANSFER');
  const [reference, setReference] = useState('');

  useEffect(() => setActivePlan(user?.plan || 'PROFESSIONAL'), [user?.plan]);
  useEffect(() => { apiClient.get('/public/plans').then(({ data }) => setPlans(Array.isArray(data) ? data.filter((plan: any) => plan.isActive) : [])).catch(() => toast.error('Unable to load subscription plans')); }, []);

  const fallbackPlans: any[] = [];
  const visiblePlans = plans.length ? plans : fallbackPlans;

  const handleProofChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) { toast.error('Please select a JPG or PNG screenshot.'); return; }
    if (file.size > 2 * 1024 * 1024) { toast.error('Screenshot must be 2 MB or smaller.'); return; }
    setProofBusy(true);
    try { const uploaded = await uploadImage(file, 'payment-proof'); setProof(uploaded.url); setProofName(file.name); toast.success('Payment screenshot uploaded securely.'); }
    catch (error) { setProof(''); setProofName(''); toast.error(error instanceof Error ? error.message : 'Unable to upload screenshot.'); }
    finally { setProofBusy(false); }
  };

  const clearProof = () => { setProof(''); setProofName(''); };

  const handleUpgrade = async (plan: any) => {
    const planKey = String(plan.planKey || plan.name || '').toUpperCase();
    const isFreeTrial = false;
    const isCurrentActivePlan = planKey === activePlan && user?.activationStatus === 'ACTIVE';
    if (isCurrentActivePlan && isFreeTrial) return;
    if (user?.role !== 'SCHOOL_ADMIN' || !user.schoolId) { toast.info(`Selected ${plan.name} plan.`); return; }
    if (!isFreeTrial && !hasPaymentProof(reference, proof)) { toast.error('Enter a transaction ID or attach a payment screenshot.'); return; }
    setSubmitting(true);
    try {
      await apiClient.post('/auth/onboarding-payment', {
        schoolId: user.schoolId,
        plan: planKey,
        method: isFreeTrial ? 'Free Trial' : method,
        reference: isFreeTrial || !reference.trim() ? undefined : reference.trim(),
        amount: Number(plan.price) || 0,
        screenshotUrl: isFreeTrial ? undefined : proof,
      });
      toast.success(isFreeTrial ? 'Free trial request submitted.' : isCurrentActivePlan ? 'Renewal payment submitted for verification.' : 'Payment submitted. Super Admin will verify it.');
      if (!isFreeTrial) { clearProof(); setReference(''); }
    } catch (error: any) {
      const message = error?.response?.data?.message;
      toast.error(Array.isArray(message) ? message[0] : message || 'Unable to submit payment.');
    } finally { setSubmitting(false); }
  };

  return <div className="space-y-8">
    <div><h1 className="text-3xl font-black text-foreground">Subscription & Billing</h1><p className="mt-1 text-sm text-muted-foreground">Select a plan and submit payment proof. Reference ID is optional when your payment method does not provide one.</p></div>

    <div className="flex flex-col gap-4 rounded-3xl bg-gradient-to-br from-violet-600 to-indigo-700 p-6 text-white shadow-xl md:flex-row md:items-center md:justify-between md:p-8"><div><div className="flex items-center gap-2"><span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-widest">{user?.activationStatus === 'PAYMENT_PENDING' ? 'Payment Pending' : 'Active Plan'}</span><ShieldCheck size={18} /></div><h2 className="mt-3 text-3xl font-black">{activePlan} Plan</h2><p className="mt-1 text-sm text-white/70">Billing changes become active after Super Admin payment verification.</p></div><div className="flex items-center gap-2 text-sm font-bold text-white/80"><Calendar size={18} /> Live subscription status</div></div>

    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-6">{visiblePlans.map((plan, index) => { const planKey = String(plan.planKey || plan.name || '').toUpperCase(); const isCurrent = planKey === activePlan; const isRenewableCurrent = isCurrent && planKey !== 'FREE_TRIAL' && user?.role === 'SCHOOL_ADMIN' && user?.activationStatus === 'ACTIVE'; const price = Number(plan.price) || 0; return <motion.div key={planKey} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .05 }} className={`relative flex flex-col justify-between rounded-3xl border-2 ${planKey === 'PROFESSIONAL' ? 'border-primary shadow-lg shadow-primary/10' : 'border-border'} bg-card p-6`}>
      {plan.badge && <span className="absolute right-3 top-3 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-black uppercase text-primary-foreground">{plan.badge}</span>}
      <div><h3 className="flex items-center gap-1.5 text-lg font-extrabold text-foreground">{plan.star && <Star size={16} className="fill-amber-500 text-amber-500" />}{plan.name}</h3><div className="my-4 flex items-baseline gap-1"><span className="text-3xl font-black text-foreground">{price === 0 ? 'Free' : `PKR ${price.toLocaleString()}`}</span><span className="text-xs text-muted-foreground">{plan.period}</span></div><ul className="my-5 space-y-2 text-xs text-muted-foreground">{(plan.features || []).map((feature: string) => <li key={feature} className="flex items-center gap-2"><CheckCircle2 size={13} className="shrink-0 text-primary" />{feature}</li>)}</ul></div>
      <button onClick={() => handleUpgrade(plan)} disabled={(!isRenewableCurrent && isCurrent) || submitting || proofBusy} className="w-full rounded-xl bg-primary py-2.5 text-xs font-bold text-primary-foreground disabled:cursor-default disabled:bg-accent disabled:text-accent-foreground">{submitting ? 'Submitting...' : isRenewableCurrent ? 'Renew Plan' : isCurrent ? 'Current Active Plan' : 'Select Plan'}</button>
    </motion.div>; })}</div>

    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm"><div className="flex items-center gap-2"><CreditCard size={17} className="text-primary" /><h3 className="font-black text-foreground">Payment details</h3></div><p className="mt-1 text-xs text-muted-foreground">Enter the actual transaction/reference ID or upload a payment screenshot. Either one is required.</p><div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2"><label className="text-xs font-bold text-foreground">Payment Method<select value={method} onChange={(e) => setMethod(e.target.value)} disabled={submitting} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-medium outline-none">{SCHOOL_PAYMENT_METHODS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><label className="text-xs font-bold text-foreground">Transaction / Reference ID <span className="font-normal text-muted-foreground">(Optional)</span><input value={reference} onChange={(e) => setReference(e.target.value)} disabled={submitting} placeholder="Optional — leave blank if not provided" className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-medium outline-none" /></label></div><div className="mt-4"><label className="flex items-center gap-2 text-sm font-bold text-foreground"><Upload size={16} /> Payment Proof <span className="text-xs font-normal text-muted-foreground">(optional if reference ID entered)</span></label><p className="mt-1 text-xs text-muted-foreground">PNG/JPG. Upload up to 2 MB; screenshot is stored securely in SchoolOS media storage. Optional when a transaction/reference ID is provided.</p><input type="file" accept="image/png,image/jpeg" disabled={proofBusy || submitting} onChange={handleProofChange} className="mt-3 block w-full text-xs text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-xs file:font-bold file:text-primary-foreground" />{proofBusy && <p className="mt-2 text-xs text-primary">Uploading screenshot securely...</p>}{proof && !proofBusy && <div className="mt-3 flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3"><div className="flex items-center gap-2"><CheckCircle2 size={16} className="text-emerald-500" /><div><p className="max-w-[260px] truncate text-xs font-bold text-foreground">{proofName}</p><p className="text-[11px] text-emerald-600">Proof uploaded and ready</p></div></div><button type="button" onClick={clearProof} className="rounded-lg p-2 text-muted-foreground hover:bg-accent"><X size={15} /></button></div>}</div></div>

    <div className="rounded-2xl border border-border bg-card p-6 text-center"><ReceiptText className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="text-sm font-black text-foreground">Payment history is managed by Super Admin</p><p className="mt-1 text-xs text-muted-foreground">After approval, your payment is automatically recorded in the platform ledger and the subscription expiry is calculated from the plan period.</p></div>
  </div>;
}
