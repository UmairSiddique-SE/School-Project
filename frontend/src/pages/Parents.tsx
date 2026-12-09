import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Eye, Loader2, Mail, Phone, Plus, RefreshCw, Search,
  UserRound, UsersRound, X, User, Heart, Link, Users,
  Check, ArrowUpRight, AlertCircle, GraduationCap, CheckCircle, Trash2, Copy, KeyRound
} from 'lucide-react';
import apiClient from '@/api/apiClient';
import { useAuth } from '@/context/AuthContext';
import { toast } from 'sonner';

type Parent = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  relation?: string;
  fatherCnicMasked?: string | null;
  motherCnicMasked?: string | null;
  students?: Array<{
    student?: {
      id: string;
      name: string;
      admissionNo?: string;
      section?: { name?: string; class?: { name?: string } };
    };
  }>;
};

const phoneFormat = (value: string) => {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  return digits.length <= 4 ? digits : `${digits.slice(0, 4)}-${digits.slice(4)}`;
};

export default function Parents() {
  const { user } = useAuth();
  const isSchoolAdmin = user?.role === 'SCHOOL_ADMIN';
  const [parents, setParents] = useState<Parent[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [selected, setSelected] = useState<Parent | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{ email: string; password: string; title?: string } | null>(null);
  const [editingCredentials, setEditingCredentials] = useState<Parent | null>(null);
  const [credentialEmail, setCredentialEmail] = useState('');
  const [credentialPassword, setCredentialPassword] = useState('');
  const [updatingCredentials, setUpdatingCredentials] = useState(false);
  const [lookupCnic, setLookupCnic] = useState('');
  const [lookupResults, setLookupResults] = useState<any[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [linkStudentId, setLinkStudentId] = useState('');
  const [linkingParentId, setLinkingParentId] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: '', email: '', phone: '', relation: 'FATHER', fatherStatus: 'ALIVE',
    guardianName: '', guardianRelation: 'UNCLE', guardianPhone: '',
    password: '', studentId: ''
  });

  const load = async () => {
    setLoading(true);
    try {
      const [pRes, sRes] = await Promise.all([
        apiClient.get('/people/parents'),
        apiClient.get('/people/students'),
      ]);
      setParents(Array.isArray(pRes.data) ? pRes.data : []);
      setStudents(Array.isArray(sRes.data) ? sRes.data : []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Unable to load parent data');
      setParents([]); setStudents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return parents.filter((p) =>
      !q || `${p.name} ${p.email || ''} ${p.phone || ''} ${p.relation || ''}`.toLowerCase().includes(q)
    );
  }, [parents, query]);

  const linkedChildren = parents.reduce((sum, p) => sum + (p.students?.length || 0), 0);
  const withChildren = parents.filter((p) => (p.students?.length || 0) > 0).length;

  const lookupParentByCnic = async () => {
    if (!/^\d{5}-?\d{7}-?\d$/.test(lookupCnic.replace(/\s/g, ''))) {
      toast.error('Enter a valid 13-digit CNIC (with or without dashes).');
      return;
    }
    setLookupLoading(true);
    try {
      const response = await apiClient.get('/people/parents/lookup-cnic', { params: { cnic: lookupCnic } });
      setLookupResults(Array.isArray(response.data) ? response.data : []);
      if (!response.data?.length) toast.info('No existing parent found with this CNIC in this school.');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to search parent CNIC.');
    } finally {
      setLookupLoading(false);
    }
  };

  const linkExistingParent = async (parentId: string) => {
    if (!linkStudentId) {
      toast.error('Select the student before linking the existing parent.');
      return;
    }
    setLinkingParentId(parentId);
    try {
      await apiClient.post('/people/parents/link-student', {
        parentId,
        studentId: linkStudentId,
        confirmed: true,
        isPrimary: false,
      });
      toast.success('Existing parent linked to the selected student.');
      setLookupResults([]);
      setLookupCnic('');
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to link parent to student.');
    } finally {
      setLinkingParentId(null);
    }
  };

  const deleteParent = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to remove ${name}'s account? This will unlink associated students and disable login.`)) return;
    try {
      await apiClient.delete(`/people/parents/${id}`);
      toast.success(`Parent account for "${name}" removed successfully`);
      await load();
      if (selected?.id === id) setSelected(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to remove parent account');
    }
  };

  const createParent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const accountName = form.fatherStatus === 'DECEASED' && form.guardianName ? form.guardianName : form.name;
      const accountPhone = form.fatherStatus === 'DECEASED' && form.guardianPhone ? form.guardianPhone : form.phone;
      const accountRelation = form.fatherStatus === 'DECEASED' ? `GUARDIAN (${form.guardianRelation})` : 'FATHER';

      const passwordBytes = new Uint8Array(12);
      window.crypto.getRandomValues(passwordBytes);
      const generatedPassword = form.password || `P${Array.from(passwordBytes, (value) => value.toString(36).padStart(2, '0')).join('')}!9a`;
      const loginEmail = form.email.trim().toLowerCase();
      const response = await apiClient.post('/people/parents', {
        name: accountName,
        phone: accountPhone || undefined,
        email: loginEmail,
        relation: accountRelation,
        studentId: form.studentId || undefined,
        password: generatedPassword,
      });
      setCreatedCredentials({
        email: response.data?.email || loginEmail,
        password: generatedPassword,
      });
      toast.success('Parent/Guardian account created. Save the login credentials shown next.');
      setForm({
        name: '', email: '', phone: '', relation: 'FATHER', fatherStatus: 'ALIVE',
        guardianName: '', guardianRelation: 'UNCLE', guardianPhone: '',
        password: '', studentId: ''
      });
      setShowAdd(false);
      setStep(1);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Unable to create parent');
    } finally {
      setSaving(false);
    }
  };

  const saveParentCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCredentials) return;
    if (credentialPassword.trim().length < 12) {
      toast.error('Password must be at least 12 characters');
      return;
    }
    setUpdatingCredentials(true);
    try {
      const email = credentialEmail.trim().toLowerCase();
      await apiClient.patch(`/people/parents/${editingCredentials.id}/credentials`, {
        email,
        password: credentialPassword,
      });
      setCreatedCredentials({ email, password: credentialPassword, title: 'Parent portal credentials updated' });
      setEditingCredentials(null);
      setSelected(null);
      setCredentialPassword('');
      await load();
      toast.success('Parent login updated. The next sign-in will require email OTP verification.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Unable to update parent login');
    } finally {
      setUpdatingCredentials(false);
    }
  };

  const formSteps = [
    { id: 1, title: 'Parent Info', icon: User },
    { id: 2, title: 'Link & Access', icon: Link },
    { id: 3, title: 'Review', icon: CheckCircle },
  ];

  return (
    <div className="space-y-8 animate-fade-in pb-20 max-w-[1400px] mx-auto">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/[0.06] pb-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase tracking-widest">Parent Registry</h1>
          <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mt-1">
            {parents.length} Total Parent Accounts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => void load()} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/10 bg-white/[0.02] text-slate-400 font-bold text-[9px] uppercase hover:bg-white/[0.05] transition-all">
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={() => { setStep(1); setShowAdd(true); }} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white font-black text-[9px] uppercase tracking-widest hover:scale-105 transition-all shadow-lg shadow-primary/20">
            <Plus size={14} /> Add Parent
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Parents',
            value: parents.length,
            icon: UsersRound,
            gradient: 'from-violet-500/[0.08] via-card/70 to-card',
            border: 'border-violet-500/25 hover:border-violet-500/50',
            glow: 'bg-violet-500/15 group-hover:bg-violet-500/25',
            iconBox: 'bg-cyan-500/10 text-cyan-600 dark:text-violet-400 border-violet-500/25',
            labelColor: 'text-violet-600 dark:text-violet-400',
            dotColor: 'bg-violet-500',
            dotPing: 'bg-violet-400',
            shadow: 'shadow-violet-500/[0.04] hover:shadow-violet-500/15',
            subtitle: 'Registered accounts',
          },
          {
            label: 'With Children',
            value: withChildren,
            icon: Heart,
            gradient: 'from-rose-500/[0.08] via-card/70 to-card',
            border: 'border-rose-500/25 hover:border-rose-500/50',
            glow: 'bg-rose-500/15 group-hover:bg-rose-500/25',
            iconBox: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25',
            labelColor: 'text-rose-600 dark:text-rose-400',
            dotColor: 'bg-rose-500',
            dotPing: 'bg-rose-400',
            shadow: 'shadow-rose-500/[0.04] hover:shadow-rose-500/15',
            subtitle: 'Family profiles active',
          },
          {
            label: 'Linked Students',
            value: linkedChildren,
            icon: GraduationCap,
            gradient: 'from-emerald-500/[0.08] via-card/70 to-card',
            border: 'border-emerald-500/25 hover:border-emerald-500/50',
            glow: 'bg-emerald-500/15 group-hover:bg-emerald-500/25',
            iconBox: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
            labelColor: 'text-emerald-600 dark:text-emerald-400',
            dotColor: 'bg-emerald-500',
            dotPing: 'bg-emerald-400',
            shadow: 'shadow-emerald-500/[0.04] hover:shadow-emerald-500/15',
            subtitle: 'Enrolled wards linked',
          },
          {
            label: 'Unlinked Parents',
            value: parents.length - withChildren,
            icon: UserRound,
            gradient: 'from-amber-500/[0.08] via-card/70 to-card',
            border: 'border-amber-500/25 hover:border-amber-500/50',
            glow: 'bg-amber-500/15 group-hover:bg-amber-500/25',
            iconBox: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25',
            labelColor: 'text-amber-600 dark:text-amber-400',
            dotColor: 'bg-amber-500',
            dotPing: 'bg-amber-400',
            shadow: 'shadow-amber-500/[0.04] hover:shadow-amber-500/15',
            subtitle: 'Pending student link',
          },
        ].map(({ label, value, icon: Icon, gradient, border, glow, iconBox, labelColor, dotColor, dotPing, shadow, subtitle }) => (
          <div
            key={label}
            className={`group relative overflow-hidden rounded-3xl border ${border} bg-gradient-to-br ${gradient} p-5 shadow-lg ${shadow} backdrop-blur-xl transition-all duration-300 hover:-translate-y-1`}
          >
            <div className={`pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full ${glow} blur-2xl transition-all duration-500 group-hover:scale-150`} />
            <div className="relative flex items-start justify-between">
              <div>
                <p className={`text-[10px] font-black uppercase tracking-wider ${labelColor}`}>{label}</p>
                <h4 className="mt-2 text-2xl sm:text-3xl font-black text-foreground tracking-tight">
                  {value}
                </h4>
              </div>
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${iconBox} border shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}>
                <Icon size={20} strokeWidth={2.2} />
              </div>
            </div>
            <div className="relative mt-4 flex items-center gap-2 text-[11px] font-medium text-slate-500 dark:text-muted-foreground">
              <span className="relative flex h-2 w-2">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${dotPing} opacity-75`} />
                <span className={`relative inline-flex rounded-full h-2 w-2 ${dotColor}`} />
              </span>
              <span>{subtitle}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Search Bar */}
      <div className="bg-card/60 p-4 rounded-[24px] border border-border/80 shadow-sm backdrop-blur-xl">
        <div className="relative">
          <Search size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, email, phone or relation..."
            className="w-full pl-14 pr-6 py-3.5 rounded-2xl bg-background/80 border border-border text-foreground placeholder:text-slate-500 dark:text-muted-foreground text-sm focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all font-medium outline-none"
          />
        </div>
      </div>

      {/* Existing parent lookup and safe CNIC-based family linking */}
      <div className="rounded-2xl border border-border bg-card/70 p-5 shadow-sm space-y-4">
        <div>
          <h2 className="text-sm font-black uppercase tracking-wider text-foreground">Find an existing parent</h2>
          <p className="mt-1 text-xs text-muted-foreground">Search by CNIC to avoid duplicate parent accounts. Only masked CNIC values are displayed.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <input
            value={lookupCnic}
            onChange={(event) => setLookupCnic(event.target.value)}
            placeholder="CNIC e.g. 35202-1234567-1"
            inputMode="numeric"
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none focus:border-primary"
          />
          <select
            value={linkStudentId}
            onChange={(event) => setLinkStudentId(event.target.value)}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none focus:border-primary"
          >
            <option value="">Select student to link</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>{student.name} {student.admissionNo ? `· ${student.admissionNo}` : ''}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void lookupParentByCnic()}
            disabled={lookupLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-xs font-black uppercase tracking-wider text-white disabled:opacity-50"
          >
            {lookupLoading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
            Find parent
          </button>
        </div>
        {lookupResults.length > 0 && (
          <div className="space-y-2">
            {lookupResults.map((parent) => (
              <div key={parent.id} className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-bold text-foreground">{parent.name}</p>
                  <p className="text-xs text-muted-foreground">{parent.relation || 'Parent'} · {parent.phone || 'No phone'} · Father CNIC: {parent.fatherCnicMasked || '—'} · Mother CNIC: {parent.motherCnicMasked || '—'}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Already linked children: {(parent.children || []).map((child: any) => child.name).join(', ') || 'None'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void linkExistingParent(parent.id)}
                  disabled={Boolean(linkingParentId)}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-primary/30 px-4 py-2 text-xs font-bold text-primary hover:bg-primary/10 disabled:opacity-50"
                >
                  {linkingParentId === parent.id ? <Loader2 size={14} className="animate-spin" /> : <Link size={14} />}
                  Link selected student
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Cards Grid */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm mb-4">
        <div className="bg-gradient-to-r from-cyan-500 via-sky-500 to-blue-600 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <UsersRound size={18} />
            <span className="font-bold text-sm sm:text-base">Parent & Guardian Accounts Directory</span>
          </div>
          <span className="bg-white/20 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">{filtered.length} Accounts</span>
        </div>
      </div>
      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 size={48} className="animate-spin text-primary" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-40 space-y-6">
          <div className="h-24 w-24 rounded-[32px] bg-primary/10 flex items-center justify-center text-primary mx-auto border border-primary/20">
            <UsersRound size={48} className="opacity-40" />
          </div>
          <div className="space-y-2">
            <p className="font-black text-3xl text-white tracking-tighter">No parent records</p>
            <p className="text-sm text-slate-500 uppercase tracking-widest">Add a parent account to get started</p>
          </div>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((p, i) => (
            <motion.button
              key={p.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              onClick={() => setSelected(p)}
              className="text-left glass-elevated p-6 rounded-[28px] border border-white/[0.06] bg-white/[0.01] hover:border-primary/30 transition-all duration-300 hover:-translate-y-1 group"
            >
              {/* Card Header */}
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-violet-500 to-rose-600 flex items-center justify-center text-white text-2xl font-black border border-white/10 group-hover:scale-110 transition-transform duration-500">
                  {p.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-black text-white text-lg tracking-tight truncate group-hover:text-violet-400 transition-colors">{p.name}</p>
                  <span className="text-[9px] font-black uppercase tracking-widest text-slate-500 bg-white/[0.04] px-2 py-0.5 rounded-lg border border-white/[0.06]">
                    {p.relation || 'Parent'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span title="View details" className="p-1.5 text-slate-400 hover:text-primary transition-colors">
                    <Eye size={16} />
                  </span>
                  {isSchoolAdmin && (
                    <button
                      type="button"
                      title="Delete parent account"
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteParent(p.id, p.name);
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>

              {/* Contact */}
              <div className="mt-5 space-y-2">
                <div className="flex items-center gap-2 text-[11px] text-slate-400 font-bold">
                  <Mail size={12} className="text-slate-600 shrink-0" />
                  <span className="truncate">{p.email || 'No email on record'}</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-400 font-bold">
                  <Phone size={12} className="text-slate-600 shrink-0" />
                  <span>{p.phone || 'No phone on record'}</span>
                </div>
              </div>

              {/* Linked Students */}
              <div className="mt-5 pt-4 border-t border-white/[0.05]">
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-3">
                  Linked Students ({p.students?.length || 0})
                </p>
                {p.students?.slice(0, 2).map(({ student }) =>
                  student ? (
                    <div key={student.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05] mb-2">
                      <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-600 flex items-center justify-center text-white font-black text-xs">
                        {student.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{student.name}</p>
                        <p className="text-[9px] text-slate-500 font-bold">
                          {student.admissionNo || '—'} • {student.section?.class?.name || 'Not assigned'}
                        </p>
                      </div>
                    </div>
                  ) : null
                )}
                {!p.students?.length && (
                  <p className="text-xs text-slate-600 font-bold">No linked student yet</p>
                )}
              </div>
            </motion.button>
          ))}
        </div>
      )}

      {/* Parent Detail Modal */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
            onClick={() => setSelected(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-950/95 border border-white/[0.08] rounded-[40px] shadow-2xl w-full max-w-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="relative p-8 border-b border-white/[0.06] flex items-center gap-6">
                <div className="absolute top-0 right-0 h-40 w-40 bg-rose-500/10 rounded-full blur-[60px] pointer-events-none" />
                <div className="h-20 w-20 rounded-3xl bg-gradient-to-br from-violet-500 to-rose-600 flex items-center justify-center text-white text-3xl font-black border border-white/10">
                  {selected.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-2xl font-black text-white tracking-tight">{selected.name}</h2>
                  <p className="text-xs text-slate-500 font-bold mt-1">
                    {selected.relation || 'Parent'} • {selected.email || 'No email'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    title="Update parent portal email and password"
                    onClick={() => {
                      setCredentialEmail(selected.email || '');
                      setCredentialPassword('');
                      setEditingCredentials(selected);
                    }}
                    className="h-10 px-3.5 rounded-xl bg-violet-500/10 text-violet-300 border border-violet-500/20 flex items-center gap-1.5 hover:bg-violet-500 hover:text-white transition-all text-xs font-bold"
                  >
                    <KeyRound size={14} />
                    <span>Reset Login</span>
                  </button>
                  <button
                    type="button"
                    title="Delete parent account"
                    onClick={() => void deleteParent(selected.id, selected.name)}
                    className="h-10 px-3.5 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center gap-1.5 hover:bg-rose-500 hover:text-white transition-all text-xs font-bold"
                  >
                    <Trash2 size={14} />
                    <span>Delete</span>
                  </button>
                  <button onClick={() => setSelected(null)}
                    className="h-10 w-10 rounded-xl bg-white/5 text-slate-400 border border-white/10 flex items-center justify-center hover:bg-white/10 hover:text-white transition-all">
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Info Grid */}
              <div className="p-8 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { label: 'Phone', value: selected.phone || '—' },
                    { label: 'Relation', value: selected.relation || '—' },
                    { label: 'Email', value: selected.email || '—' },
                    { label: 'Children', value: String(selected.students?.length || 0) },
                  ].map(({ label, value }) => (
                    <div key={label} className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
                      <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{label}</p>
                      <p className="text-sm font-bold text-white mt-1 truncate">{value}</p>
                    </div>
                  ))}
                </div>

                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-3">Linked Students</p>
                  {selected.students?.length ? (
                    <div className="space-y-3">
                      {selected.students.map(({ student }) =>
                        student ? (
                          <div key={student.id} className="flex items-center gap-4 p-4 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
                            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-600 flex items-center justify-center text-white font-black">
                              {student.name.charAt(0)}
                            </div>
                            <div>
                              <p className="font-black text-sm text-white">{student.name}</p>
                              <p className="text-[10px] text-slate-500 font-bold">
                                {student.admissionNo || '—'} • {student.section?.class?.name || 'Not assigned'} / {student.section?.name || '—'}
                              </p>
                            </div>
                          </div>
                        ) : null
                      )}
                    </div>
                  ) : (
                    <div className="p-8 rounded-2xl border border-dashed border-white/[0.08] text-center text-sm text-slate-500 font-bold">
                      No linked students yet
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Parent Modal (Multi-step) */}
      <AnimatePresence>
        {showAdd && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.95, y: 20, opacity: 0 }}
              className="bg-slate-950/95 border border-white/[0.08] rounded-[40px] shadow-2xl w-full max-w-2xl overflow-hidden"
            >
              {/* Header */}
              <div className="p-8 border-b border-white/[0.06] flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">People Management</p>
                  <h2 className="text-2xl font-black text-white mt-1">Register Parent Account</h2>
                </div>
                <button type="button" onClick={() => setShowAdd(false)}
                  className="h-10 w-10 rounded-xl bg-white/5 text-slate-400 border border-white/10 flex items-center justify-center hover:bg-rose-500 hover:text-white transition-all">
                  <X size={16} />
                </button>
              </div>

              {/* Step indicator */}
              <div className="flex items-center justify-center gap-2 px-8 py-4 border-b border-white/[0.04]">
                {formSteps.map((s, idx) => (
                  <div key={s.id} className="flex items-center gap-2">
                    <div className={`h-8 w-8 rounded-xl flex items-center justify-center transition-all duration-300 ${step >= s.id ? 'bg-primary text-white' : 'bg-white/[0.03] text-slate-700 opacity-50'} ${step === s.id ? 'scale-110 shadow-lg shadow-primary/20' : ''}`}>
                      <s.icon size={12} />
                    </div>
                    <span className={`text-[9px] font-black uppercase tracking-widest hidden sm:block ${step === s.id ? 'text-white' : 'text-slate-600'}`}>{s.title}</span>
                    {idx < formSteps.length - 1 && <div className={`h-[1px] w-8 rounded-full mx-1 ${step > s.id ? 'bg-primary' : 'bg-white/[0.05]'}`} />}
                  </div>
                ))}
              </div>

              <form onSubmit={createParent} className="p-8 space-y-6">
                <AnimatePresence mode="wait">
                  {/* Step 1: Father / Guardian Info */}
                  {step === 1 && (
                    <motion.div key="p1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-4">
                      <div className="flex items-center gap-2 border-b border-white/[0.05] pb-3">
                        <User size={12} className="text-primary" />
                        <h3 className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Father / Guardian Information</h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Father Full Name *</label>
                          <input required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                            placeholder="Father Full Name" className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-white/[0.08] text-white focus:border-primary outline-none transition-all font-bold" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Father Status *</label>
                          <select value={form.fatherStatus} onChange={(e) => setForm((p) => ({ ...p, fatherStatus: e.target.value }))}
                            className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-white/[0.08] text-cyan-400 focus:border-primary outline-none transition-all font-bold">
                            <option value="ALIVE">Alive (حـیات)</option>
                            <option value="DECEASED">Deceased (مرحوم)</option>
                          </select>
                        </div>
                        {form.fatherStatus === 'ALIVE' ? (
                          <>
                            <div className="space-y-1">
                              <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Father Phone Number *</label>
                              <input required value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: phoneFormat(e.target.value) }))}
                                placeholder="0300-1234567" maxLength={12} className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-white/[0.08] text-white focus:border-primary outline-none transition-all font-mono font-bold" />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Parent Email (Required for OTP login) *</label>
                              <input type="email" required value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                                placeholder="parent@example.com" className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-white/[0.08] text-white focus:border-primary outline-none transition-all font-bold" />
                              <p className="text-[9px] text-slate-500 mt-1">Use a real inbox the parent can access. Generated placeholder emails cannot receive login OTPs.</p>
                            </div>
                          </>
                        ) : (
                          <div className="md:col-span-2 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-3">
                            <p className="text-[10px] font-black text-amber-400 uppercase tracking-wider">
                              Guardian Details (Father is Deceased)
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Guardian Name *</label>
                                <input required value={form.guardianName} onChange={(e) => setForm((p) => ({ ...p, guardianName: e.target.value }))}
                                  placeholder="Guardian Full Name" className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/[0.08] text-white text-xs font-bold" />
                              </div>
                              <div>
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Relation *</label>
                                <select value={form.guardianRelation} onChange={(e) => setForm((p) => ({ ...p, guardianRelation: e.target.value }))}
                                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/[0.08] text-white text-xs font-bold">
                                  <option value="UNCLE">Uncle</option>
                                  <option value="AUNT">Aunt</option>
                                  <option value="GRANDPARENT">Grandparent</option>
                                  <option value="SIBLING">Sibling</option>
                                  <option value="OTHER">Other Guardian</option>
                                </select>
                              </div>
                              <div>
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Guardian Mobile *</label>
                                <input required value={form.guardianPhone} onChange={(e) => setForm((p) => ({ ...p, guardianPhone: phoneFormat(e.target.value) }))}
                                  placeholder="0300-1234567" maxLength={12} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/[0.08] text-white text-xs font-mono font-bold" />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {/* Step 2: Link & Access */}
                  {step === 2 && (
                    <motion.div key="p2" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-4">
                      <div className="flex items-center gap-2 border-b border-white/[0.05] pb-3">
                        <Link size={12} className="text-violet-400" />
                        <h3 className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Link & Portal Access</h3>
                      </div>
                      <div className="space-y-4">
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Link Student (Optional)</label>
                          <select value={form.studentId} onChange={(e) => setForm((p) => ({ ...p, studentId: e.target.value }))}
                            className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-white/[0.08] text-white focus:border-primary outline-none transition-all font-bold">
                            <option value="">No student yet</option>
                            {students.map((s) => (
                              <option key={s.id} value={s.id}>{s.name} {s.admissionNo ? `• ${s.admissionNo}` : ''}</option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Portal Password (12+ chars)</label>
                          <input type="password" minLength={12} value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                            placeholder="Leave blank to auto-generate" className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-white/[0.08] text-white focus:border-primary outline-none transition-all font-mono font-bold" />
                        </div>
                        <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/10 flex items-center gap-3">
                          <AlertCircle size={18} className="text-amber-400 shrink-0" />
                          <p className="text-[10px] text-slate-400 leading-relaxed">
                            If password is left blank, a secure password will be auto-generated and displayed after creation.
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Step 3: Review */}
                  {step === 3 && (
                    <motion.div key="p3" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-4">
                      <div className="flex items-center gap-2 border-b border-white/[0.05] pb-3">
                        <CheckCircle size={12} className="text-primary" />
                        <h3 className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Final Review</h3>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { label: 'Father Name', value: form.name },
                          { label: 'Father Status', value: form.fatherStatus === 'DECEASED' ? 'Deceased (مرحوم)' : 'Alive (حیات)' },
                          { label: 'Primary Contact', value: form.fatherStatus === 'DECEASED' ? `${form.guardianName} (${form.guardianPhone || '—'})` : (form.phone || '—') },
                          { label: 'Role / Relation', value: form.fatherStatus === 'DECEASED' ? `Guardian (${form.guardianRelation})` : 'Father' },
                          { label: 'Linked Student', value: form.studentId ? (students.find((s) => s.id === form.studentId)?.name || '—') : 'None' },
                          { label: 'Password', value: form.password ? '••••••••••••' : 'Auto-generated' },
                        ].map(({ label, value }) => (
                          <div key={label} className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.05]">
                            <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{label}</p>
                            <p className="text-sm font-bold text-white mt-1 truncate">{value}</p>
                          </div>
                        ))}
                      </div>
                      <div className="p-4 rounded-2xl bg-primary/5 border border-primary/10 flex items-center gap-3">
                        <AlertCircle size={20} className="text-primary shrink-0" />
                        <p className="text-[10px] text-slate-400 leading-relaxed">
                          A portal account will be created for <strong className="text-white">{form.fatherStatus === 'DECEASED' ? form.guardianName || form.name : form.name}</strong> and saved to the database.
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Footer */}
                <div className="flex items-center justify-between pt-4 border-t border-white/[0.06]">
                  <button type="button"
                    onClick={() => { if (step > 1) setStep(step - 1); else setShowAdd(false); }}
                    className="px-6 py-2.5 rounded-xl border border-white/[0.1] text-slate-500 font-black text-[9px] uppercase tracking-widest hover:bg-white/[0.05] hover:text-white transition-all flex items-center gap-2">
                    <X size={14} />{step === 1 ? 'Cancel' : 'Previous'}
                  </button>
                  {step < 3 ? (
                    <button type="button"
                      onClick={() => setStep(step + 1)}
                      disabled={step === 1 && !form.name}
                      className="px-10 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-white font-black text-[9px] uppercase tracking-widest hover:bg-primary hover:border-primary transition-all duration-300 disabled:opacity-30 flex items-center gap-2">
                      Proceed Next <ArrowUpRight size={14} />
                    </button>
                  ) : (
                    <button type="submit" disabled={saving}
                      className="px-14 py-3 rounded-xl bg-primary text-white font-black text-[10px] uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-2xl shadow-primary/30 flex items-center gap-3">
                      {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                      Create Parent
                    </button>
                  )}
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {editingCredentials && (
        <div className="fixed inset-0 z-[125] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
          <motion.form onSubmit={saveParentCredentials} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md space-y-4 rounded-3xl border border-violet-500/20 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-500/10 text-violet-300"><KeyRound size={21} /></div>
              <div><h2 className="text-lg font-black text-white">Update Parent Login</h2><p className="text-xs text-slate-400">{editingCredentials.name}</p></div>
            </div>
            <label className="block space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Deliverable parent email</span>
              <input type="email" required value={credentialEmail} onChange={(e) => setCredentialEmail(e.target.value)} placeholder="parent@example.com" className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white outline-none focus:border-violet-400" />
            </label>
            <label className="block space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">New password (12+ characters)</span>
              <input type="password" required minLength={12} value={credentialPassword} onChange={(e) => setCredentialPassword(e.target.value)} placeholder="Create a new parent password" className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white outline-none focus:border-violet-400" />
            </label>
            <p className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-[10px] leading-relaxed text-amber-200">This updates the parent login email and password, removes trusted devices, and requires email OTP verification at the next sign-in.</p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingCredentials(null)} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-bold text-slate-300">Cancel</button>
              <button type="submit" disabled={updatingCredentials} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{updatingCredentials ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />} Update Login</button>
            </div>
          </motion.form>
        </div>
      )}

      {createdCredentials && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <motion.div initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="w-full max-w-md rounded-3xl border border-emerald-500/20 bg-slate-900 p-6 shadow-2xl">
            <div className="mb-5 flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-400"><CheckCircle size={22} /></div>
              <div><h2 className="text-lg font-black text-white">{createdCredentials.title || 'Parent account created'}</h2><p className="text-xs text-slate-400">Share these credentials with the parent securely.</p></div>
            </div>
            <div className="space-y-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="mb-1 text-[9px] font-black uppercase tracking-widest text-slate-500">Login email</p>
                <p className="break-all text-sm font-bold text-white">{createdCredentials.email}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="mb-1 text-[9px] font-black uppercase tracking-widest text-slate-500">Temporary password</p>
                <p className="break-all font-mono text-sm font-bold text-white">{createdCredentials.password}</p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => { void navigator.clipboard.writeText(`Email: ${createdCredentials.email}\nPassword: ${createdCredentials.password}`); toast.success('Credentials copied'); }} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-violet-500"><Copy size={14} /> Copy credentials</button>
              <button type="button" onClick={() => setCreatedCredentials(null)} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-bold text-slate-300 hover:bg-white/5">Close</button>
            </div>
            <p className="mt-4 text-[10px] leading-relaxed text-amber-300/80">The parent must use this password with their registered email and complete the email OTP verification on first login.</p>
          </motion.div>
        </div>
      )}
    </div>
  );
}
