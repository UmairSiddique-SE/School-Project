import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Loader2, Plus, RefreshCw, X, XCircle } from 'lucide-react';
import apiClient from '@/api/apiClient';
import { useAuth } from '@/context/AuthContext';
import { toast } from 'sonner';

type LeaveRequest = {
  id: string;
  type: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
  remarks?: string | null;
  staff?: { name: string; employeeNo: string } | null;
  teacher?: { name: string; employeeNo: string } | null;
};

type EmployeeOption = { id: string; name: string; employeeNo: string };

const MANAGEMENT_ROLES = new Set(['SCHOOL_ADMIN', 'HR_MANAGER']);

export default function LeaveManagement() {
  const { user } = useAuth();
  const role = user?.role || '';
  const canReview = MANAGEMENT_ROLES.has(role);
  const [items, setItems] = useState<LeaveRequest[]>([]);
  const [staff, setStaff] = useState<EmployeeOption[]>([]);
  const [teachers, setTeachers] = useState<EmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [employee, setEmployee] = useState('');
  const [form, setForm] = useState({ type: 'CASUAL', startDate: '', endDate: '', reason: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const requests = [apiClient.get('/people/leaves')];
      if (canReview) requests.push(apiClient.get('/people/staff'), apiClient.get('/people/teachers'));
      const results = await Promise.all(requests);
      setItems(Array.isArray(results[0].data) ? results[0].data : []);
      if (canReview) {
        setStaff(Array.isArray(results[1]?.data) ? results[1].data : []);
        setTeachers(Array.isArray(results[2]?.data) ? results[2].data : []);
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to load leave requests.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [canReview]);

  useEffect(() => { void load(); }, [load]);

  const pendingCount = useMemo(() => items.filter((item) => item.status === 'PENDING').length, [items]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload: any = { ...form };
      if (canReview) {
        if (!employee) throw new Error('Select a teacher or staff member.');
        const [kind, id] = employee.split(':');
        payload[kind === 'teacher' ? 'teacherId' : 'staffId'] = id;
      }
      await apiClient.post('/people/leaves', payload);
      toast.success('Leave request submitted.');
      setShowForm(false);
      setForm({ type: 'CASUAL', startDate: '', endDate: '', reason: '' });
      setEmployee('');
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || 'Unable to submit leave request.');
    } finally {
      setSaving(false);
    }
  };

  const review = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setReviewing(id);
    try {
      await apiClient.patch(`/people/leaves/${id}/status`, { status });
      toast.success(status === 'APPROVED' ? 'Leave approved.' : 'Leave rejected.');
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to update leave request.');
    } finally {
      setReviewing(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground">Leave Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">{items.length} requests · {pendingCount} awaiting review</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-bold text-foreground">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={() => setShowForm((value) => !value)} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white">
            {showForm ? <X size={15} /> : <Plus size={15} />} {showForm ? 'Close' : canReview ? 'Create request' : 'Apply for leave'}
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-border bg-card p-5 md:grid-cols-2">
          <label className="space-y-1 text-sm font-semibold text-foreground">
            Leave type
            <select value={form.type} onChange={(e) => setForm((v) => ({ ...v, type: e.target.value }))} className="w-full rounded-xl border border-border bg-background p-3">
              {['CASUAL', 'SICK', 'ANNUAL', 'EMERGENCY', 'MATERNITY', 'PATERNITY', 'OTHER'].map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
          {canReview && (
            <label className="space-y-1 text-sm font-semibold text-foreground">
              Employee
              <select required value={employee} onChange={(e) => setEmployee(e.target.value)} className="w-full rounded-xl border border-border bg-background p-3">
                <option value="">Select teacher or staff</option>
                <optgroup label="Teachers">{teachers.map((item) => <option key={item.id} value={`teacher:${item.id}`}>{item.name} · {item.employeeNo}</option>)}</optgroup>
                <optgroup label="Staff">{staff.map((item) => <option key={item.id} value={`staff:${item.id}`}>{item.name} · {item.employeeNo}</option>)}</optgroup>
              </select>
            </label>
          )}
          <label className="space-y-1 text-sm font-semibold text-foreground">
            Start date
            <input required type="date" value={form.startDate} onChange={(e) => setForm((v) => ({ ...v, startDate: e.target.value }))} className="w-full rounded-xl border border-border bg-background p-3" />
          </label>
          <label className="space-y-1 text-sm font-semibold text-foreground">
            End date
            <input required type="date" min={form.startDate || undefined} value={form.endDate} onChange={(e) => setForm((v) => ({ ...v, endDate: e.target.value }))} className="w-full rounded-xl border border-border bg-background p-3" />
          </label>
          <label className="space-y-1 text-sm font-semibold text-foreground md:col-span-2">
            Reason
            <textarea required maxLength={2000} value={form.reason} onChange={(e) => setForm((v) => ({ ...v, reason: e.target.value }))} className="min-h-24 w-full rounded-xl border border-border bg-background p-3" placeholder="Add a short reason for this leave request." />
          </label>
          <div className="md:col-span-2">
            <button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
              {saving && <Loader2 size={15} className="animate-spin" />} Submit request
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={36} /></div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">No leave requests found.</div>
      ) : (
        <div className="grid gap-3">
          {items.map((item) => {
            const employeeName = item.teacher?.name || item.staff?.name || 'Employee';
            const statusColor = item.status === 'APPROVED' ? 'text-emerald-600 bg-emerald-500/10' : item.status === 'REJECTED' ? 'text-rose-600 bg-rose-500/10' : 'text-amber-600 bg-amber-500/10';
            return (
              <article key={item.id} className="rounded-2xl border border-border bg-card p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bold text-foreground">{employeeName}</h2>
                      <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold uppercase">{item.type}</span>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${statusColor}`}>{item.status}</span>
                    </div>
                    <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays size={14} /> {new Date(item.startDate).toLocaleDateString()} — {new Date(item.endDate).toLocaleDateString()}</p>
                    <p className="mt-2 text-sm text-foreground">{item.reason}</p>
                    {item.remarks && <p className="mt-2 text-xs text-muted-foreground">Review note: {item.remarks}</p>}
                  </div>
                  {canReview && item.status === 'PENDING' && (
                    <div className="flex shrink-0 gap-2">
                      <button disabled={Boolean(reviewing)} onClick={() => void review(item.id, 'APPROVED')} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
                        {reviewing === item.id ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} Approve
                      </button>
                      <button disabled={Boolean(reviewing)} onClick={() => void review(item.id, 'REJECTED')} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
                        {reviewing === item.id ? <Loader2 size={13} className="animate-spin" /> : <XCircle size={13} />} Reject
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
