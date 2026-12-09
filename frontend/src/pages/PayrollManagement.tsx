import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, Plus, RefreshCw, WalletCards } from 'lucide-react';
import apiClient from '@/api/apiClient';
import { useAuth } from '@/context/AuthContext';
import { toast } from 'sonner';

type Employee = { id: string; name: string; employeeNo: string; salary?: number | null };
type Payroll = {
  id: string; month: number; year: number; basicSalary: number; allowances: number;
  deductions: number; netSalary: number; isPaid: boolean; paidDate?: string | null;
  staff?: Employee | null; teacher?: Employee | null;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MANAGEMENT_ROLES = new Set(['SCHOOL_ADMIN', 'HR_MANAGER']);

export default function PayrollManagement() {
  const { user } = useAuth();
  const role = user?.role || '';
  const canManage = MANAGEMENT_ROLES.has(role);
  const [items, setItems] = useState<Payroll[]>([]);
  const [staff, setStaff] = useState<Employee[]>([]);
  const [teachers, setTeachers] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [employee, setEmployee] = useState('');
  const now = new Date();
  const [form, setForm] = useState({
    month: String(now.getMonth() + 1),
    year: String(now.getFullYear()),
    basicSalary: '',
    allowances: '0',
    deductions: '0',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const requests = [apiClient.get('/people/payroll')];
      if (canManage) requests.push(apiClient.get('/people/staff'), apiClient.get('/people/teachers'));
      const results = await Promise.all(requests);
      setItems(Array.isArray(results[0].data) ? results[0].data : []);
      if (canManage) {
        setStaff(Array.isArray(results[1]?.data) ? results[1].data : []);
        setTeachers(Array.isArray(results[2]?.data) ? results[2].data : []);
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to load payroll records.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => { void load(); }, [load]);

  const totals = useMemo(() => ({
    count: items.length,
    pending: items.filter((item) => !item.isPaid).length,
    paid: items.filter((item) => item.isPaid).reduce((sum, item) => sum + item.netSalary, 0),
  }), [items]);

  const selectedEmployee = employee ? [...teachers.map((item) => ({ ...item, kind: 'teacher' })), ...staff.map((item) => ({ ...item, kind: 'staff' }))].find((item) => `${item.kind}:${item.id}` === employee) : null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!employee) { toast.error('Select a teacher or staff member.'); return; }
    const [kind, id] = employee.split(':');
    setSaving(true);
    try {
      await apiClient.post('/people/payroll/generate', {
        [kind === 'teacher' ? 'teacherId' : 'staffId']: id,
        month: Number(form.month),
        year: Number(form.year),
        basicSalary: Number(form.basicSalary),
        allowances: Number(form.allowances),
        deductions: Number(form.deductions),
      });
      toast.success('Payroll generated and saved as pending.');
      setShowForm(false);
      setEmployee('');
      setForm((value) => ({ ...value, basicSalary: '', allowances: '0', deductions: '0' }));
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to generate payroll.');
    } finally {
      setSaving(false);
    }
  };

  const markPaid = async (id: string) => {
    setPayingId(id);
    try {
      await apiClient.patch(`/people/payroll/${id}/pay`, {});
      toast.success('Payroll marked paid and salary expense posted to the ledger.');
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to mark payroll as paid.');
    } finally {
      setPayingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground">Payroll</h1>
          <p className="mt-1 text-sm text-muted-foreground">Generate salary records and track paid payroll against the school ledger.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-bold text-foreground"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh</button>
          {canManage && <button onClick={() => setShowForm((value) => !value)} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white"><Plus size={15} /> Generate payroll</button>}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs font-bold uppercase text-muted-foreground">Payroll records</p><p className="mt-2 text-2xl font-black text-foreground">{totals.count}</p></div>
        <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs font-bold uppercase text-muted-foreground">Pending payroll</p><p className="mt-2 text-2xl font-black text-amber-600">{totals.pending}</p></div>
        <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs font-bold uppercase text-muted-foreground">Paid salary total</p><p className="mt-2 text-2xl font-black text-emerald-600">PKR {totals.paid.toLocaleString('en-PK')}</p></div>
      </div>

      {showForm && canManage && (
        <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-border bg-card p-5 md:grid-cols-2">
          <label className="space-y-1 text-sm font-semibold text-foreground md:col-span-2">
            Employee
            <select required value={employee} onChange={(e) => {
              const value = e.target.value;
              setEmployee(value);
              const selected = value ? [...teachers.map((item) => ({ ...item, kind: 'teacher' })), ...staff.map((item) => ({ ...item, kind: 'staff' }))].find((item) => `${item.kind}:${item.id}` === value) : null;
              setForm((state) => ({ ...state, basicSalary: selected?.salary ? String(selected.salary) : '' }));
            }} className="w-full rounded-xl border border-border bg-background p-3">
              <option value="">Select employee</option>
              <optgroup label="Teachers">{teachers.map((item) => <option key={item.id} value={`teacher:${item.id}`}>{item.name} · {item.employeeNo}</option>)}</optgroup>
              <optgroup label="Staff">{staff.map((item) => <option key={item.id} value={`staff:${item.id}`}>{item.name} · {item.employeeNo}</option>)}</optgroup>
            </select>
          </label>
          <label className="space-y-1 text-sm font-semibold text-foreground">
            Month
            <select value={form.month} onChange={(e) => setForm((v) => ({ ...v, month: e.target.value }))} className="w-full rounded-xl border border-border bg-background p-3">{MONTHS.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}</select>
          </label>
          <label className="space-y-1 text-sm font-semibold text-foreground">
            Year
            <input type="number" min="2000" max="2200" required value={form.year} onChange={(e) => setForm((v) => ({ ...v, year: e.target.value }))} className="w-full rounded-xl border border-border bg-background p-3" />
          </label>
          <label className="space-y-1 text-sm font-semibold text-foreground">
            Basic salary (PKR)
            <input type="number" min="0" step="0.01" required value={form.basicSalary} onChange={(e) => setForm((v) => ({ ...v, basicSalary: e.target.value }))} className="w-full rounded-xl border border-border bg-background p-3" />
          </label>
          <label className="space-y-1 text-sm font-semibold text-foreground">
            Allowances (PKR)
            <input type="number" min="0" step="0.01" value={form.allowances} onChange={(e) => setForm((v) => ({ ...v, allowances: e.target.value }))} className="w-full rounded-xl border border-border bg-background p-3" />
          </label>
          <label className="space-y-1 text-sm font-semibold text-foreground">
            Deductions (PKR)
            <input type="number" min="0" step="0.01" value={form.deductions} onChange={(e) => setForm((v) => ({ ...v, deductions: e.target.value }))} className="w-full rounded-xl border border-border bg-background p-3" />
          </label>
          <div className="flex items-end justify-between gap-3 md:col-span-2">
            <p className="text-xs text-muted-foreground">Net salary: PKR {Math.max(0, Number(form.basicSalary || 0) + Number(form.allowances || 0) - Number(form.deductions || 0)).toLocaleString('en-PK')}</p>
            <button disabled={saving || !selectedEmployee} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{saving && <Loader2 size={15} className="animate-spin" />} Save pending payroll</button>
          </div>
        </form>
      )}

      {loading ? <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={36} /></div> : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground"><WalletCards size={30} className="mx-auto mb-3 opacity-50" />No payroll records found.</div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr><th className="p-4">Employee</th><th className="p-4">Period</th><th className="p-4">Basic</th><th className="p-4">Allowances</th><th className="p-4">Deductions</th><th className="p-4">Net salary</th><th className="p-4">Status</th><th className="p-4">Action</th></tr></thead>
            <tbody>{items.map((item) => (
              <tr key={item.id} className="border-t border-border">
                <td className="p-4 font-semibold text-foreground">{item.teacher?.name || item.staff?.name || 'Employee'}<span className="block text-xs text-muted-foreground">{item.teacher?.employeeNo || item.staff?.employeeNo || ''}</span></td>
                <td className="p-4 text-foreground">{MONTHS[item.month - 1]} {item.year}</td>
                <td className="p-4">PKR {item.basicSalary.toLocaleString('en-PK')}</td>
                <td className="p-4">PKR {item.allowances.toLocaleString('en-PK')}</td>
                <td className="p-4">PKR {item.deductions.toLocaleString('en-PK')}</td>
                <td className="p-4 font-black text-foreground">PKR {item.netSalary.toLocaleString('en-PK')}</td>
                <td className="p-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${item.isPaid ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'}`}>{item.isPaid ? 'Paid' : 'Pending'}</span></td>
                <td className="p-4">{!item.isPaid && <button onClick={() => void markPaid(item.id)} disabled={Boolean(payingId)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{payingId === item.id ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} Mark paid</button>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
