import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Trash2, X, Loader2, Search, Phone, Mail,
  Award, Briefcase, Calendar, Building2, Users,
  ArrowUpRight, Check, CheckCircle, AlertCircle, User, DollarSign,
  Printer, KeyRound, RefreshCw, Copy, Shield, ShieldCheck, Power
} from 'lucide-react';
import apiClient from '@/api/apiClient';
import { useAuth, type UserRole } from '@/context/AuthContext';
import { toast } from 'sonner';
import { QUALIFICATION_CATEGORIES } from './Teachers';

interface StaffMember {
  id: string;
  employeeNo: string;
  name: string;
  email: string;
  phone?: string | null;
  designation: string;
  department?: string | null;
  salary?: number | null;
  qualification?: string | null;
  gender?: string | null;
  experience?: number | null;
  joiningDate?: string;
  isActive?: boolean;
  role?: string;
  accountStatus?: string;
  lastLoginAt?: string | null;
  payrolls?: Array<{
    id: string;
    month: number;
    year: number;
    basicSalary: number;
    allowances: number;
    deductions: number;
    netSalary: number;
    isPaid: boolean;
    paidDate?: string | null;
  }>;
}

// Teacher is managed exclusively under the Teachers module
const DESIGNATIONS = [
  'Principal',
  'Vice Principal',
  'Coordinator',
  'Accountant',
  'HR Manager',
  'Librarian',
  'Receptionist',
  'IT Administrator',
  'Lab Assistant',
  'Admin Officer',
  'Other',
];

const STAFF_ROLES: { value: UserRole; label: string; desc: string }[] = [
  { value: 'SCHOOL_ADMIN', label: 'School Administrator', desc: 'Full administrative access to school operations' },
  { value: 'IT_ADMIN', label: 'IT Administrator', desc: 'Technical troubleshooting, login assistance & password resets' },
  { value: 'ACCOUNTANT', label: 'Accountant', desc: 'Fee collection, payroll, salary slips & financial records' },
  { value: 'HR_MANAGER', label: 'HR Manager', desc: 'Staff records, recruitment, leave & staff attendance' },
  { value: 'RECEPTIONIST', label: 'Receptionist', desc: 'Admissions front-desk, visitor records & inquiries' },
  { value: 'LIBRARIAN', label: 'Librarian', desc: 'Book inventory, issuing & returns management' },
];

const DEPARTMENTS = ['Administration', 'Finance', 'HR', 'Library', 'IT', 'Academics'];

const DEPT_BY_DESIG: Record<string, string> = {
  Principal: 'Administration',
  'Vice Principal': 'Administration',
  Coordinator: 'Administration',
  Accountant: 'Finance',
  'HR Manager': 'HR',
  Librarian: 'Library',
  Receptionist: 'Administration',
  'IT Administrator': 'IT',
  'Lab Assistant': 'Academics',
  'Admin Officer': 'Administration',
  Other: 'Administration',
};

const ROLE_BY_DESIG: Record<string, UserRole> = {
  Principal: 'SCHOOL_ADMIN',
  'Vice Principal': 'SCHOOL_ADMIN',
  Coordinator: 'SCHOOL_ADMIN',
  Accountant: 'ACCOUNTANT',
  'HR Manager': 'HR_MANAGER',
  Librarian: 'LIBRARIAN',
  Receptionist: 'RECEPTIONIST',
  'IT Administrator': 'IT_ADMIN',
  'Lab Assistant': 'SCHOOL_ADMIN',
  'Admin Officer': 'SCHOOL_ADMIN',
  Other: 'SCHOOL_ADMIN',
};

function generate8DigitPassword() {
  return Math.floor(10000000 + Math.random() * 90000000).toString();
}

const EMPTY_FORM = {
  name: '',
  email: '',
  employeeNo: '',
  phone: '',
  designation: 'Principal',
  role: 'SCHOOL_ADMIN' as UserRole,
  department: 'Administration',
  salary: '',
  qualification: '',
  gender: 'MALE',
  experience: '',
  password: generate8DigitPassword(),
};

const fmtPhone = (raw: string) => {
  const d = raw.replace(/\D/g, '').slice(0, 11);
  return d.length <= 4 ? d : `${d.slice(0, 4)}-${d.slice(4)}`;
};
const fmtSalary = (v?: number | null) => (v == null ? '—' : `PKR ${v.toLocaleString('en-PK')}`);
const fmtDate = (d?: string) =>
  d ? new Date(d).toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const desigColor: Record<string, string> = {
  Principal: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  'Vice Principal': 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  Accountant: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  'HR Manager': 'bg-pink-500/10 text-pink-400 border-pink-500/20',
  Librarian: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  Receptionist: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
  'IT Administrator': 'bg-purple-500/10 text-purple-400 border-purple-500/20',
};

const roleBadgeColor: Record<string, string> = {
  SUPER_ADMIN: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  SCHOOL_ADMIN: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  IT_ADMIN: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  ACCOUNTANT: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  HR_MANAGER: 'bg-pink-500/10 text-pink-400 border-pink-500/20',
  RECEPTIONIST: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
  LIBRARIAN: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  TEACHER: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
  STUDENT: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
};

const nextNo = (staff: StaffMember[]) => {
  const prefix = 'STF';
  const pattern = new RegExp(`^${prefix}-?(\\d+)$`, 'i');
  const nums = staff.map((s) => {
    const m = s.employeeNo?.match(pattern);
    return m ? parseInt(m[1], 10) : 0;
  });
  return `${prefix}-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0')}`;
};

export default function Staff() {
  const { user } = useAuth();
  const canManageStaff = user?.role === 'SCHOOL_ADMIN' || user?.role === 'HR_MANAGER';
  const canResetPasswords = user?.role === 'SCHOOL_ADMIN' || user?.role === 'IT_ADMIN';
  const canToggleStatus = ['SCHOOL_ADMIN', 'HR_MANAGER', 'IT_ADMIN'].includes(user?.role || '');
  const canDeleteStaff = user?.role === 'SCHOOL_ADMIN';
  const canPaySalary = user?.role === 'SCHOOL_ADMIN' || user?.role === 'ACCOUNTANT';
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [actualTeacherCount, setActualTeacherCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [designationFilter, setDesignationFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);
  const [step, setStep] = useState(1);

  // Password reset state
  const [resetModalStaff, setResetModalStaff] = useState<StaffMember | null>(null);
  const [newGeneratedPass, setNewGeneratedPass] = useState(generate8DigitPassword());
  const [resettingPass, setResettingPass] = useState(false);
  const [copiedSuccess, setCopiedSuccess] = useState(false);
  const [salaryModalStaff, setSalaryModalStaff] = useState<{ staff: StaffMember; month: number; year: number; basicSalary: number; allowances: number; deductions: number; remarks: string } | null>(null);
  const [processingSalary, setProcessingSalary] = useState(false);

  const fetchStaff = () => {
    setLoading(true);
    apiClient
      .get('/people/staff')
      .then((res) => {
        const records = Array.isArray(res.data) ? res.data : [];
        setStaff(records);
        setSelectedStaff((current) => current ? records.find((item: StaffMember) => item.id === current.id) || current : current);
      })
      .catch(() => setStaff([]))
      .finally(() => setLoading(false));

    apiClient
      .get('/people/teachers')
      .then((res) => {
        if (Array.isArray(res.data)) setActualTeacherCount(res.data.length);
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchStaff();
  }, []);

  const openAddModal = () => {
    setForm({
      ...EMPTY_FORM,
      password: generate8DigitPassword(),
      employeeNo: nextNo(staff),
    });
    setStep(1);
    setShowAdd(true);
  };

  const activeCount = staff.filter((s) => s.isActive !== false && s.accountStatus !== 'INACTIVE').length;
  const totalPayroll = staff.reduce((acc, s) => acc + (s.salary || 0), 0);

  const filtered = useMemo(() => {
    return staff.filter((s) => {
      const q = search.toLowerCase();
      const ms =
        !q ||
        [s.name, s.employeeNo, s.designation, s.department, s.email, s.role].some((v) =>
          String(v ?? '')
            .toLowerCase()
            .includes(q)
        );
      const md = designationFilter === 'ALL' || s.designation === designationFilter;
      const mr = roleFilter === 'ALL' || s.role === roleFilter;
      return ms && md && mr;
    });
  }, [staff, search, designationFilter, roleFilter]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.password || form.password.length !== 8) {
      toast.error('Staff password must be exactly 8 digits');
      return;
    }
    setSaving(true);
    try {
      await apiClient.post('/people/staff', {
        ...form,
        salary: form.salary ? Number(form.salary) : undefined,
        experience: form.experience ? Number(form.experience) : undefined,
      });
      toast.success(`Staff member added! Login password is ${form.password}`);
      setShowAdd(false);
      setForm({ ...EMPTY_FORM });
      setStep(1);
      fetchStaff();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Unable to add staff member');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (s: StaffMember) => {
    const newStatus = !(s.isActive !== false);
    try {
      await apiClient.patch(`/people/staff/${s.id}/status`, { isActive: newStatus });
      toast.success(`Account ${newStatus ? 'activated' : 'deactivated'} successfully`);
      fetchStaff();
      if (selectedStaff?.id === s.id) {
        setSelectedStaff({ ...selectedStaff, isActive: newStatus, accountStatus: newStatus ? 'ACTIVE' : 'INACTIVE' });
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Unable to update account status');
    }
  };

  const handleResetPassword = async () => {
    if (!resetModalStaff) return;
    setResettingPass(true);
    try {
      await apiClient.post(`/people/staff/${resetModalStaff.id}/reset-password`, {
        password: newGeneratedPass,
      });
      toast.success(`Password for ${resetModalStaff.name} reset to ${newGeneratedPass}`);
      setCopiedSuccess(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Unable to reset password');
    } finally {
      setResettingPass(false);
    }
  };

  const handleDelete = async (s: StaffMember) => {
    if (!window.confirm(`Archive ${s.name}?`)) return;
    try {
      await apiClient.delete(`/people/staff/${s.id}`);
      toast.success('Staff member archived');
      if (selectedStaff?.id === s.id) setSelectedStaff(null);
      fetchStaff();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Unable to archive');
    }
  };

  const openSalaryModal = (s: StaffMember) => {
    setSalaryModalStaff({
      staff: s,
      month: new Date().getMonth() + 1,
      year: new Date().getFullYear(),
      basicSalary: Number(s.salary || 0),
      allowances: 0,
      deductions: 0,
      remarks: '',
    });
  };

  const handlePaySalary = async () => {
    if (!salaryModalStaff) return;
    setProcessingSalary(true);
    const { staff: member } = salaryModalStaff;
    const endpoint = member.designation === 'Teacher'
      ? `/people/teachers/${member.id}/pay-salary`
      : `/people/staff/${member.id}/pay-salary`;
    try {
      await apiClient.post(endpoint, {
        month: salaryModalStaff.month,
        year: salaryModalStaff.year,
        basicSalary: salaryModalStaff.basicSalary,
        allowances: salaryModalStaff.allowances,
        deductions: salaryModalStaff.deductions,
        remarks: salaryModalStaff.remarks,
      });
      toast.success(`Salary of PKR ${(salaryModalStaff.basicSalary + salaryModalStaff.allowances - salaryModalStaff.deductions).toLocaleString()} paid to ${member.name}`);
      setSalaryModalStaff(null);
      fetchStaff();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to process salary payment');
    } finally {
      setProcessingSalary(false);
    }
  };

  const printSalarySlip = (s: StaffMember) => {
    const popup = window.open('', '_blank', 'width=800,height=750');
    if (!popup) return toast.error('Please allow popups to print salary slip');

    const payroll = s.payrolls?.find((record) => record.isPaid);
    if (!payroll) {
      toast.info('No paid payroll record exists yet. Process the salary before printing an official slip.');
      return;
    }
    const schoolName = user?.schoolName || 'SchoolOS Campus';
    const monthYear = new Date(payroll.year, payroll.month - 1, 1).toLocaleDateString('en-PK', { month: 'long', year: 'numeric' });
    const issueDate = payroll.paidDate
      ? new Date(payroll.paidDate).toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' })
      : '—';
    const basicSalary = Number(payroll.basicSalary || 0);
    const allowance = Number(payroll.allowances || 0);
    const grossSalary = basicSalary + allowance;
    const taxDeduction = Number(payroll.deductions || 0);
    const netSalary = Number(payroll.netSalary || grossSalary - taxDeduction);

    const html = `<!doctype html>
<html>
<head>
  <title>Salary Slip — ${s.name} (${monthYear})</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 24px; color: #0f172a; background: #fff; }
    .slip { max-width: 680px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; }
    .header { text-align: center; border-bottom: 2px solid #0284c7; padding-bottom: 16px; margin-bottom: 24px; }
    .header h1 { margin: 0 0 4px 0; font-size: 22px; color: #0284c7; }
    .header p { margin: 0; font-size: 13px; color: #64748b; font-weight: 600; text-transform: uppercase; }
    .details { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 24px; font-size: 13px; }
    .details-row { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px dashed #f1f5f9; }
    .table { width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 13px; }
    .table th { background: #f8fafc; text-align: left; padding: 10px; border-bottom: 2px solid #e2e8f0; font-weight: 700; }
    .table td { padding: 10px; border-bottom: 1px solid #e2e8f0; }
    .total-row { font-weight: 800; font-size: 15px; color: #0f172a; background: #f0fdf4; }
    .footer { margin-top: 40px; display: flex; justify-content: space-between; font-size: 12px; color: #64748b; }
    .sign-box { border-top: 1px solid #94a3b8; width: 180px; text-align: center; padding-top: 6px; }
  </style>
</head>
<body>
  <div class="slip">
    <div class="header">
      <h1>${schoolName}</h1>
      <p>Staff Salary Statement — ${monthYear}</p>
    </div>
    <div class="details">
      <div>
        <div class="details-row"><strong>Employee No:</strong> <span>${s.employeeNo}</span></div>
        <div class="details-row"><strong>Name:</strong> <span>${s.name}</span></div>
        <div class="details-row"><strong>Designation:</strong> <span>${s.designation}</span></div>
      </div>
      <div>
        <div class="details-row"><strong>Department:</strong> <span>${s.department || 'Administration'}</span></div>
        <div class="details-row"><strong>Issue Date:</strong> <span>${issueDate}</span></div>
        <div class="details-row"><strong>Role:</strong> <span>${s.role || 'Staff'}</span></div>
      </div>
    </div>
    <table class="table">
      <thead>
        <tr><th>Earnings & Deductions</th><th style="text-align: right;">Amount (PKR)</th></tr>
      </thead>
      <tbody>
        <tr><td>Basic Salary</td><td style="text-align: right;">${basicSalary.toLocaleString()}</td></tr>
        <tr><td>Allowances</td><td style="text-align: right;">${allowance.toLocaleString()}</td></tr>
        <tr><td>Gross Salary</td><td style="text-align: right; font-weight: 700;">${grossSalary.toLocaleString()}</td></tr>
        <tr><td>Recorded Deductions</td><td style="text-align: right; color: #dc2626;">-${taxDeduction.toLocaleString()}</td></tr>
        <tr class="total-row"><td>Net Payable Amount</td><td style="text-align: right; color: #16a34a;">PKR ${netSalary.toLocaleString()}</td></tr>
      </tbody>
    </table>
    <div class="footer">
      <div class="sign-box">Prepared By (Accounts)</div>
      <div class="sign-box">Principal / Authorized Signatory</div>
    </div>
  </div>
  <script>
    window.onload = function() { setTimeout(function() { window.print(); }, 400); };
  </script>
</body>
</html>`;

    popup.document.write(html);
    popup.document.close();
  };

  const formSteps = [
    { id: 1, title: 'Personal Info', icon: User },
    { id: 2, title: 'Role & Security', icon: Briefcase },
    { id: 3, title: 'Confirmation', icon: CheckCircle },
  ];

  return (
    <div className="space-y-8 animate-fade-in pb-20 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-border/80 pb-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground uppercase tracking-widest">
            Staff & Role Management
          </h1>
          <p className="text-muted-foreground text-[10px] font-black uppercase tracking-widest mt-1">
            {staff.length} Active Staff Personnel • Institutional RBAC Access
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchStaff}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border/80 bg-card/60 text-muted-foreground font-bold text-[9px] uppercase hover:bg-card transition-all"
          >
            Refresh
          </button>
          {canManageStaff && (
            <button
              onClick={openAddModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white font-black text-[9px] uppercase tracking-widest hover:scale-105 transition-all shadow-lg shadow-primary/20"
            >
              <Plus size={14} /> Add Staff Member
            </button>
          )}
        </div>
      </div>

      {/* Stats Cards: Accurately displays actual Teacher count and Staff count */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Staff',
            value: staff.length,
            icon: Users,
            gradient: 'from-violet-500/[0.08] via-card/70 to-card',
            border: 'border-violet-500/25 hover:border-violet-500/50',
            glow: 'bg-violet-500/15 group-hover:bg-violet-500/25',
            iconBox: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/25',
            labelColor: 'text-violet-600 dark:text-violet-400',
            dotColor: 'bg-violet-500',
            dotPing: 'bg-violet-400',
            shadow: 'shadow-violet-500/[0.04] hover:shadow-violet-500/15',
            subtitle: 'Administrative personnel',
          },
          {
            label: 'Teaching Faculty',
            value: actualTeacherCount,
            icon: Award,
            gradient: 'from-emerald-500/[0.08] via-card/70 to-card',
            border: 'border-emerald-500/25 hover:border-emerald-500/50',
            glow: 'bg-emerald-500/15 group-hover:bg-emerald-500/25',
            iconBox: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
            labelColor: 'text-emerald-600 dark:text-emerald-400',
            dotColor: 'bg-emerald-500',
            dotPing: 'bg-emerald-400',
            shadow: 'shadow-emerald-500/[0.04] hover:shadow-emerald-500/15',
            subtitle: 'Registered teaching staff',
          },
          {
            label: 'Active Accounts',
            value: activeCount,
            icon: ShieldCheck,
            gradient: 'from-cyan-500/[0.08] via-card/70 to-card',
            border: 'border-cyan-500/25 hover:border-cyan-500/50',
            glow: 'bg-cyan-500/15 group-hover:bg-cyan-500/25',
            iconBox: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/25',
            labelColor: 'text-cyan-600 dark:text-cyan-400',
            dotColor: 'bg-cyan-500',
            dotPing: 'bg-cyan-400',
            shadow: 'shadow-cyan-500/[0.04] hover:shadow-cyan-500/15',
            subtitle: 'Authorized login access',
          },
          {
            label: 'Monthly Payroll',
            value: fmtSalary(totalPayroll),
            icon: DollarSign,
            raw: true,
            gradient: 'from-amber-500/[0.08] via-card/70 to-card',
            border: 'border-amber-500/25 hover:border-amber-500/50',
            glow: 'bg-amber-500/15 group-hover:bg-amber-500/25',
            iconBox: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25',
            labelColor: 'text-amber-600 dark:text-amber-400',
            dotColor: 'bg-amber-500',
            dotPing: 'bg-amber-400',
            shadow: 'shadow-amber-500/[0.04] hover:shadow-amber-500/15',
            subtitle: 'Estimated monthly budget',
          },
        ].map(
          ({
            label,
            value,
            icon: Icon,
            gradient,
            border,
            glow,
            iconBox,
            labelColor,
            dotColor,
            dotPing,
            shadow,
            subtitle,
            raw,
          }) => (
            <div
              key={label}
              className={`group relative overflow-hidden rounded-3xl border ${border} bg-gradient-to-br ${gradient} p-5 shadow-lg ${shadow} backdrop-blur-xl transition-all duration-300 hover:-translate-y-1`}
            >
              <div
                className={`pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full ${glow} blur-2xl transition-all duration-500 group-hover:scale-150`}
              />
              <div className="relative flex items-start justify-between">
                <div>
                  <p className={`text-[10px] font-black uppercase tracking-wider ${labelColor}`}>{label}</p>
                  <h4
                    className={`mt-2 ${raw ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'} font-black text-foreground tracking-tight`}
                  >
                    {value}
                  </h4>
                </div>
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${iconBox} border shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}
                >
                  <Icon size={20} strokeWidth={2.2} />
                </div>
              </div>
              <div className="relative mt-4 flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
                <span className="relative flex h-2 w-2">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full ${dotPing} opacity-75`}
                  />
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${dotColor}`} />
                </span>
                <span>{subtitle}</span>
              </div>
            </div>
          )
        )}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-card/60 p-4 rounded-[24px] border border-border/80 shadow-sm backdrop-blur-xl">
        <div className="relative lg:col-span-6">
          <Search size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, employee ID, email, designation or role..."
            className="w-full pl-14 pr-6 py-3.5 rounded-2xl bg-background/80 border border-border text-foreground placeholder:text-muted-foreground text-sm focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all font-medium outline-none"
          />
        </div>
        <div className="lg:col-span-3">
          <select
            value={designationFilter}
            onChange={(e) => setDesignationFilter(e.target.value)}
            className="w-full px-4 py-3.5 rounded-2xl bg-background/80 border border-border text-foreground text-sm focus:border-primary outline-none transition-all font-bold cursor-pointer"
          >
            <option value="ALL">All Designations</option>
            {DESIGNATIONS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-3">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full px-4 py-3.5 rounded-2xl bg-background/80 border border-border text-foreground text-sm focus:border-primary outline-none transition-all font-bold cursor-pointer"
          >
            <option value="ALL">All Roles</option>
            {STAFF_ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Staff Table */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 size={48} className="animate-spin text-primary" />
        </div>
      ) : (
        <div className="bg-card border border-border/80 rounded-2xl overflow-hidden shadow-sm">
          <div className="bg-gradient-to-r from-cyan-600 via-sky-600 to-blue-600 px-6 py-4 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Briefcase size={18} />
              <span className="font-bold text-sm sm:text-base">Staff & Administrative Personnel Directory</span>
            </div>
            <span className="bg-white/20 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">
              {filtered.length} Staff
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="text-center py-32 space-y-4">
              <div className="h-20 w-20 rounded-3xl bg-primary/10 flex items-center justify-center text-primary mx-auto border border-primary/20">
                <Users size={40} className="opacity-40" />
              </div>
              <div className="space-y-1">
                <p className="font-black text-2xl text-foreground tracking-tight">No staff records found</p>
                <p className="text-xs text-muted-foreground uppercase tracking-widest">
                  Add staff members with specific administrative roles
                </p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/60 bg-muted/30 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">
                    <th className="text-left px-6 py-4">Identity</th>
                    <th className="text-left px-6 py-4">Employee ID</th>
                    <th className="text-left px-6 py-4">Designation</th>
                    <th className="text-left px-6 py-4 hidden md:table-cell">Assigned Role</th>
                    <th className="text-left px-6 py-4 hidden lg:table-cell">Contact</th>
                    <th className="text-left px-6 py-4 hidden xl:table-cell">Salary</th>
                    <th className="text-left px-6 py-4 hidden md:table-cell">Account Status</th>
                    <th className="text-right px-6 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {filtered.map((s, i) => (
                    <motion.tr
                      key={s.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.02 }}
                      className="border-b border-border/40 last:border-0 hover:bg-muted/40 transition-all cursor-pointer group"
                      onClick={() => setSelectedStaff(s)}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-4">
                          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center text-white font-black text-base shadow border border-white/10 group-hover:scale-105 transition-transform">
                            {s.name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-black text-foreground group-hover:text-primary transition-colors truncate">
                              {s.name}
                            </p>
                            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-semibold">
                              <Calendar size={10} /> Joined {fmtDate(s.joiningDate)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-3 py-1 rounded-xl font-mono text-xs font-black text-foreground bg-muted border border-border tracking-wider">
                          {s.employeeNo || '—'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider border ${desigColor[s.designation] || 'bg-muted text-muted-foreground border-border'}`}
                        >
                          {s.designation}
                        </span>
                      </td>
                      <td className="px-6 py-4 hidden md:table-cell">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider border flex items-center gap-1 w-fit ${roleBadgeColor[s.role || 'SCHOOL_ADMIN'] || 'bg-muted text-muted-foreground border-border'}`}
                        >
                          <Shield size={10} /> {s.role || 'SCHOOL_ADMIN'}
                        </span>
                      </td>
                      <td className="px-6 py-4 hidden lg:table-cell">
                        <div className="text-xs text-muted-foreground space-y-0.5">
                          <div className="flex items-center gap-1.5 font-medium truncate max-w-[180px]">
                            <Mail size={11} /> {s.email}
                          </div>
                          {s.phone && (
                            <div className="flex items-center gap-1.5 font-mono text-[11px]">
                              <Phone size={11} /> {s.phone}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 hidden xl:table-cell">
                        <span className="font-bold text-amber-500 text-xs">{fmtSalary(s.salary)}</span>
                      </td>
                      <td className="px-6 py-4 hidden md:table-cell">
                        <span
                          className={`px-3 py-1 text-[9px] font-black uppercase tracking-wider rounded-full border ${s.isActive !== false ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-rose-500/10 text-rose-500 border-rose-500/20'}`}
                        >
                          {s.isActive !== false ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          {canResetPasswords && (
                            <button
                              onClick={() => {
                                setResetModalStaff(s);
                                setNewGeneratedPass(generate8DigitPassword());
                                setCopiedSuccess(false);
                              }}
                              className="h-9 w-9 rounded-xl bg-muted hover:bg-primary/20 text-muted-foreground hover:text-primary transition-all flex items-center justify-center border border-border"
                              title="Reset 8-digit Password"
                            >
                              <KeyRound size={14} />
                            </button>
                          )}
                          {canToggleStatus && (
                            <button
                              onClick={() => handleToggleStatus(s)}
                              className={`h-9 w-9 rounded-xl transition-all flex items-center justify-center border border-border ${s.isActive !== false ? 'bg-muted hover:bg-amber-500/20 text-muted-foreground hover:text-amber-500' : 'bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20'}`}
                              title={s.isActive !== false ? 'Deactivate Account' : 'Activate Account'}
                            >
                              <Power size={14} />
                            </button>
                          )}
                          {canPaySalary && (
                            <button
                              onClick={() => openSalaryModal(s)}
                              className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 transition-all flex items-center justify-center border border-emerald-500/20"
                              title="Pay Monthly Salary"
                            >
                              <DollarSign size={14} />
                            </button>
                          )}
                          <button
                            onClick={() => printSalarySlip(s)}
                            className="h-9 w-9 rounded-xl bg-muted hover:bg-emerald-500/20 text-muted-foreground hover:text-emerald-500 transition-all flex items-center justify-center border border-border"
                            title="Print Paid Salary Slip"
                          >
                            <Printer size={14} />
                          </button>
                          {canDeleteStaff && (
                            <button
                              onClick={() => handleDelete(s)}
                              className="h-9 w-9 rounded-xl bg-muted hover:bg-rose-500/20 text-muted-foreground hover:text-rose-500 transition-all flex items-center justify-center border border-border"
                              title="Archive Staff"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Staff Detail Modal */}
      <AnimatePresence>
        {selectedStaff && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
            onClick={() => setSelectedStaff(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card border border-border/80 rounded-[32px] shadow-2xl w-full max-w-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative p-6 border-b border-border/60 flex items-center gap-5">
                <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center text-white text-2xl font-black border border-white/10">
                  {selectedStaff.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-xl font-black text-foreground tracking-tight">{selectedStaff.name}</h2>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider border ${desigColor[selectedStaff.designation] || 'bg-muted text-muted-foreground border-border'}`}
                    >
                      {selectedStaff.designation}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider border ${roleBadgeColor[selectedStaff.role || 'SCHOOL_ADMIN'] || 'bg-muted text-muted-foreground border-border'}`}
                    >
                      Role: {selectedStaff.role || 'SCHOOL_ADMIN'}
                    </span>
                    <span className="text-[10px] text-muted-foreground font-bold">{selectedStaff.department || ''}</span>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedStaff(null)}
                  className="h-9 w-9 rounded-xl bg-muted text-muted-foreground border border-border flex items-center justify-center hover:bg-rose-500 hover:text-white transition-all"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-6 grid grid-cols-2 md:grid-cols-3 gap-3">
                {[
                  { label: 'Employee ID', value: selectedStaff.employeeNo },
                  { label: 'Login Email', value: selectedStaff.email },
                  { label: 'Phone', value: selectedStaff.phone || '—' },
                  { label: 'Gender', value: selectedStaff.gender || '—' },
                  { label: 'Qualification', value: selectedStaff.qualification || '—' },
                  { label: 'Experience', value: selectedStaff.experience != null ? `${selectedStaff.experience} yrs` : '—' },
                  { label: 'Monthly Salary', value: fmtSalary(selectedStaff.salary) },
                  { label: 'Joining Date', value: fmtDate(selectedStaff.joiningDate) },
                  { label: 'Account Status', value: selectedStaff.isActive !== false ? 'Active' : 'Inactive' },
                ].map(({ label, value }) => (
                  <div key={label} className="p-3.5 rounded-2xl bg-muted/30 border border-border/60 space-y-1">
                    <p className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">{label}</p>
                    <p className="text-xs font-bold text-foreground truncate">{value}</p>
                  </div>
                ))}
              </div>

              <div className="px-6 pb-6">
                <div className="rounded-2xl border border-border overflow-hidden">
                  <div className="px-4 py-3 bg-muted/30 border-b border-border flex items-center justify-between">
                    <h4 className="text-xs font-black uppercase tracking-wider text-foreground">Recent Payroll History</h4>
                    <span className="text-[10px] font-bold text-muted-foreground">{selectedStaff.payrolls?.length || 0} records</span>
                  </div>
                  {selectedStaff.payrolls?.length ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-muted/20 text-[9px] uppercase tracking-wider text-muted-foreground">
                          <tr><th className="px-4 py-2">Pay Period</th><th className="px-4 py-2">Net Salary</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Paid Date</th></tr>
                        </thead>
                        <tbody>
                          {selectedStaff.payrolls.map((record) => (
                            <tr key={record.id} className="border-t border-border/60">
                              <td className="px-4 py-2 font-bold text-foreground">{new Date(record.year, record.month - 1, 1).toLocaleDateString('en-PK', { month: 'short', year: 'numeric' })}</td>
                              <td className="px-4 py-2 font-bold text-emerald-500">{fmtSalary(record.netSalary)}</td>
                              <td className="px-4 py-2"><span className={record.isPaid ? 'text-emerald-500 font-bold' : 'text-amber-500 font-bold'}>{record.isPaid ? 'Paid' : 'Pending'}</span></td>
                              <td className="px-4 py-2 text-muted-foreground">{fmtDate(record.paidDate || undefined)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="px-4 py-5 text-xs text-muted-foreground">No payroll records have been processed for this employee yet.</p>
                  )}
                </div>
              </div>

              <div className="p-5 bg-muted/20 border-t border-border/60 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  {canResetPasswords && (
                    <button
                      onClick={() => {
                        setResetModalStaff(selectedStaff);
                        setNewGeneratedPass(generate8DigitPassword());
                        setCopiedSuccess(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/30 text-xs font-bold flex items-center gap-1.5 hover:bg-amber-500/20 transition"
                    >
                      <KeyRound size={14} /> Reset 8-Digit Password
                    </button>
                  )}
                  {canToggleStatus && (
                    <button
                      onClick={() => handleToggleStatus(selectedStaff)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${selectedStaff.isActive !== false ? 'bg-rose-500/10 text-rose-500 border border-rose-500/30 hover:bg-rose-500/20' : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/30 hover:bg-emerald-500/20'}`}
                    >
                      <Power size={14} /> {selectedStaff.isActive !== false ? 'Deactivate Account' : 'Activate Account'}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {canPaySalary && (
                    <button onClick={() => openSalaryModal(selectedStaff)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 hover:brightness-110 transition">
                      <DollarSign size={14} /> Pay Salary
                    </button>
                  )}
                  <button
                    onClick={() => printSalarySlip(selectedStaff)}
                    className="px-4 py-2 rounded-xl bg-muted border border-border text-foreground text-xs font-bold flex items-center gap-1.5 hover:bg-accent transition"
                  >
                    <Printer size={14} /> Print Paid Salary Slip
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Password Reset Modal */}
      <AnimatePresence>
        {resetModalStaff && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
            onClick={() => setResetModalStaff(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card border border-border/80 rounded-[32px] shadow-2xl w-full max-w-md overflow-hidden p-6 space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center border border-amber-500/20">
                    <KeyRound size={20} />
                  </div>
                  <div>
                    <h3 className="font-black text-foreground">Reset Staff Password</h3>
                    <p className="text-xs text-muted-foreground">{resetModalStaff.name}</p>
                  </div>
                </div>
                <button
                  onClick={() => setResetModalStaff(null)}
                  className="h-8 w-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center hover:bg-muted/80"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-muted/40 border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                    Auto-Generated 8-Digit Code
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const p = generate8DigitPassword();
                      setNewGeneratedPass(p);
                      setCopiedSuccess(false);
                    }}
                    className="text-xs font-bold text-primary flex items-center gap-1 hover:underline"
                  >
                    <RefreshCw size={12} /> Regenerate
                  </button>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-background border border-border">
                  <span className="font-mono text-2xl font-black text-amber-500 tracking-widest">
                    {newGeneratedPass}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(newGeneratedPass);
                      setCopiedSuccess(true);
                      toast.success('Password copied to clipboard!');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-muted text-foreground text-xs font-bold flex items-center gap-1 hover:bg-muted/80"
                  >
                    {copiedSuccess ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                    {copiedSuccess ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Provide this 8-digit PIN to <strong>{resetModalStaff.name}</strong> along with their email (
                  <span className="font-mono text-foreground">{resetModalStaff.email}</span>) to log into the school portal.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetModalStaff(null)}
                  className="px-4 py-2 rounded-xl border border-border text-xs font-bold text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={resettingPass}
                  onClick={handleResetPassword}
                  className="px-5 py-2 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-primary/20 hover:brightness-110 disabled:opacity-50 flex items-center gap-2"
                >
                  {resettingPass ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                  Confirm Reset Password
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Staff Modal */}
      <AnimatePresence>
        {showAdd && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 20, opacity: 0 }}
              className="bg-card border border-border/80 rounded-[36px] shadow-2xl w-full max-w-3xl overflow-hidden"
            >
              <div className="p-6 border-b border-border/60 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.25em]">
                    Staff Administration
                  </p>
                  <h2 className="text-xl font-black text-foreground mt-0.5">Register Staff Member</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="h-9 w-9 rounded-xl bg-muted text-muted-foreground border border-border flex items-center justify-center hover:bg-rose-500 hover:text-white transition-all"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Step indicator */}
              <div className="flex items-center justify-center gap-2 px-6 py-3 border-b border-border/40">
                {formSteps.map((s, idx) => (
                  <div key={s.id} className="flex items-center gap-2">
                    <div
                      className={`h-7 w-7 rounded-lg flex items-center justify-center transition-all duration-300 text-xs font-bold ${step >= s.id ? 'bg-primary text-white' : 'bg-muted text-muted-foreground opacity-50'} ${step === s.id ? 'scale-110 shadow-lg shadow-primary/20' : ''}`}
                    >
                      <s.icon size={13} />
                    </div>
                    <span
                      className={`text-[9px] font-black uppercase tracking-wider hidden sm:block ${step === s.id ? 'text-foreground' : 'text-muted-foreground'}`}
                    >
                      {s.title}
                    </span>
                    {idx < formSteps.length - 1 && (
                      <div
                        className={`h-[1px] w-8 rounded-full mx-1 ${step > s.id ? 'bg-primary' : 'bg-border'}`}
                      />
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handleAdd} className="p-6 space-y-5">
                <AnimatePresence mode="wait">
                  {step === 1 && (
                    <motion.div
                      key="st1"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="space-y-4"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1 md:col-span-2">
                          <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                            Full Name *
                          </label>
                          <input
                            required
                            value={form.name}
                            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                            placeholder="e.g. Muhammad Aslam"
                            className="w-full px-4 py-2.5 rounded-xl bg-background border border-border text-foreground focus:border-primary outline-none transition-all font-bold text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                            Email (Login ID) *
                          </label>
                          <input
                            required
                            type="email"
                            value={form.email}
                            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                            placeholder="staff@school.edu.pk"
                            className="w-full px-4 py-2.5 rounded-xl bg-background border border-border text-foreground focus:border-primary outline-none transition-all font-bold text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                            Phone
                          </label>
                          <input
                            value={form.phone}
                            onChange={(e) => setForm((p) => ({ ...p, phone: fmtPhone(e.target.value) }))}
                            placeholder="0300-0000000"
                            maxLength={12}
                            className="w-full px-4 py-2.5 rounded-xl bg-background border border-border text-foreground focus:border-primary outline-none transition-all font-mono font-bold text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                            Gender
                          </label>
                          <select
                            value={form.gender}
                            onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))}
                            className="w-full px-4 py-2.5 rounded-xl bg-background border border-border text-foreground focus:border-primary outline-none transition-all font-bold text-sm"
                          >
                            <option value="MALE">Male</option>
                            <option value="FEMALE">Female</option>
                            <option value="OTHER">Other</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                            Qualification
                          </label>
                          <select
                            value={form.qualification}
                            onChange={(e) => setForm((p) => ({ ...p, qualification: e.target.value }))}
                            className="w-full px-4 py-2.5 rounded-xl bg-background border border-border text-foreground focus:border-primary outline-none transition-all font-bold text-sm"
                          >
                            <option value="">Select Qualification</option>
                            {QUALIFICATION_CATEGORIES.map((group) => (
                              <optgroup key={group.category} label={group.category} className="font-bold">
                                {group.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </optgroup>
                            ))}
                          </select>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {step === 2 && (
                    <motion.div
                      key="st2"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="space-y-4"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                            Employee ID
                          </label>
                          <div className="px-4 py-2.5 rounded-xl bg-muted border border-border text-amber-500 font-mono font-black text-sm">
                            {form.employeeNo}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                            Designation (No Teachers) *
                          </label>
                          <select
                            required
                            value={form.designation}
                            onChange={(e) => {
                              const d = e.target.value;
                              setForm((p) => ({
                                ...p,
                                designation: d,
                                department: DEPT_BY_DESIG[d] || 'Administration',
                                role: ROLE_BY_DESIG[d] || 'SCHOOL_ADMIN',
                              }));
                            }}
                            className="w-full px-4 py-2.5 rounded-xl bg-background border border-border text-foreground focus:border-primary outline-none transition-all font-bold text-sm"
                          >
                            {DESIGNATIONS.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                            Assigned Portal Role *
                          </label>
                          <select
                            required
                            value={form.role}
                            onChange={(e) => setForm((p) => ({ ...p, role: e.target.value as UserRole }))}
                            className="w-full px-4 py-2.5 rounded-xl bg-background border border-border text-foreground focus:border-primary outline-none transition-all font-bold text-sm"
                          >
                            {STAFF_ROLES.map((r) => (
                              <option key={r.value} value={r.value}>
                                {r.label} ({r.value})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                            Department
                          </label>
                          <select
                            value={form.department}
                            onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                            className="w-full px-4 py-2.5 rounded-xl bg-background border border-border text-foreground focus:border-primary outline-none transition-all font-bold text-sm"
                          >
                            {DEPARTMENTS.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                            Monthly Salary (PKR)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={form.salary}
                            onChange={(e) => setForm((p) => ({ ...p, salary: e.target.value }))}
                            placeholder="0"
                            className="w-full px-4 py-2.5 rounded-xl bg-background border border-border text-foreground focus:border-primary outline-none transition-all font-bold text-sm"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                            Experience (Years)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={form.experience}
                            onChange={(e) => setForm((p) => ({ ...p, experience: e.target.value }))}
                            placeholder="0"
                            className="w-full px-4 py-2.5 rounded-xl bg-background border border-border text-foreground focus:border-primary outline-none transition-all font-bold text-sm"
                          />
                        </div>

                        {/* Auto-Generated 8-Digit Password */}
                        <div className="space-y-1.5 md:col-span-2 pt-2">
                          <div className="flex items-center justify-between">
                            <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest ml-1">
                              Auto-Generated Portal Password (8 Digits) *
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const newP = generate8DigitPassword();
                                setForm((p) => ({ ...p, password: newP }));
                                toast.info(`New 8-digit password generated: ${newP}`);
                              }}
                              className="text-[10px] font-bold text-primary flex items-center gap-1 hover:underline"
                            >
                              <RefreshCw size={11} /> Regenerate 8-digit PIN
                            </button>
                          </div>
                          <div className="relative flex items-center">
                            <input
                              required
                              minLength={8}
                              maxLength={8}
                              value={form.password}
                              onChange={(e) => {
                                const val = e.target.value.replace(/\D/g, '').slice(0, 8);
                                setForm((p) => ({ ...p, password: val }));
                              }}
                              placeholder="8-digit PIN"
                              className="w-full pl-4 pr-24 py-2.5 rounded-xl bg-background border border-border text-amber-500 font-mono text-base tracking-widest font-black focus:border-primary outline-none transition-all"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(form.password);
                                toast.success('Password copied to clipboard!');
                              }}
                              className="absolute right-2 px-3 py-1 rounded-lg bg-muted hover:bg-muted/80 text-foreground text-[10px] font-bold uppercase transition flex items-center gap-1 border border-border"
                            >
                              <Copy size={11} /> Copy
                            </button>
                          </div>
                          <p className="text-[10px] text-muted-foreground ml-1">
                            Auto-generated 8-digit numeric security credential for staff login.
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {step === 3 && (
                    <motion.div
                      key="st3"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="space-y-4"
                    >
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { label: 'Name', value: form.name },
                          { label: 'Email / Login ID', value: form.email },
                          { label: 'Designation', value: form.designation },
                          { label: 'Assigned Role', value: form.role },
                          { label: 'Department', value: form.department },
                          { label: 'Employee ID', value: form.employeeNo },
                          { label: 'Monthly Salary', value: form.salary ? `PKR ${Number(form.salary).toLocaleString()}` : '—' },
                          { label: '8-Digit Password', value: form.password },
                        ].map(({ label, value }) => (
                          <div key={label} className="p-3 rounded-xl bg-muted/30 border border-border/60">
                            <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">{label}</p>
                            <p className="text-xs font-bold text-foreground mt-0.5 truncate">{value}</p>
                          </div>
                        ))}
                      </div>

                      <div className="p-4 rounded-2xl bg-primary/10 border border-primary/20 flex items-center gap-3">
                        <AlertCircle size={20} className="text-primary shrink-0" />
                        <p className="text-[11px] text-foreground leading-relaxed">
                          Staff member <strong className="text-primary">{form.name}</strong> will be registered with role{' '}
                          <strong className="text-primary">{form.role}</strong> and login credentials{' '}
                          <strong className="font-mono">{form.email}</strong>.
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="flex items-center justify-between pt-4 border-t border-border/60">
                  <button
                    type="button"
                    onClick={() => {
                      if (step > 1) setStep(step - 1);
                      else setShowAdd(false);
                    }}
                    className="px-5 py-2.5 rounded-xl border border-border text-muted-foreground font-bold text-[10px] uppercase tracking-wider hover:bg-muted transition-all flex items-center gap-1.5"
                  >
                    <X size={14} />
                    {step === 1 ? 'Cancel' : 'Previous'}
                  </button>

                  {step < 3 ? (
                    <button
                      type="button"
                      onClick={() => setStep(step + 1)}
                      disabled={step === 1 && (!form.name || !form.email)}
                      className="px-6 py-2.5 rounded-xl bg-primary text-white font-bold text-[10px] uppercase tracking-wider hover:brightness-110 transition-all disabled:opacity-40 flex items-center gap-2"
                    >
                      Next Step <ArrowUpRight size={14} />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-8 py-2.5 rounded-xl bg-primary text-white font-black text-[10px] uppercase tracking-wider hover:scale-105 active:scale-95 transition-all shadow-xl shadow-primary/25 flex items-center gap-2"
                    >
                      {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                      Save & Register Staff
                    </button>
                  )}
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {salaryModalStaff && (
          <motion.div
            className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => !processingSalary && setSalaryModalStaff(null)}
          >
            <motion.div
              className="w-full max-w-lg rounded-3xl border border-border bg-card shadow-2xl overflow-hidden"
              initial={{ y: 18, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: 18, scale: 0.98 }}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="p-6 border-b border-border flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-foreground">Process Monthly Salary</h3>
                  <p className="text-xs text-muted-foreground mt-1">{salaryModalStaff.staff.name} · {salaryModalStaff.staff.employeeNo}</p>
                </div>
                <button onClick={() => !processingSalary && setSalaryModalStaff(null)} className="h-9 w-9 rounded-xl bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center">
                  <X size={16} />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Month</span>
                    <input type="number" min="1" max="12" value={salaryModalStaff.month} onChange={(e) => setSalaryModalStaff({ ...salaryModalStaff, month: Number(e.target.value) })} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold text-foreground" />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Year</span>
                    <input type="number" min="2000" max="2200" value={salaryModalStaff.year} onChange={(e) => setSalaryModalStaff({ ...salaryModalStaff, year: Number(e.target.value) })} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold text-foreground" />
                  </label>
                </div>
                <label className="block space-y-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Basic Salary (PKR)</span>
                  <input type="number" min="0" value={salaryModalStaff.basicSalary} onChange={(e) => setSalaryModalStaff({ ...salaryModalStaff, basicSalary: Number(e.target.value) })} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold text-foreground" />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Allowances (PKR)</span>
                    <input type="number" min="0" value={salaryModalStaff.allowances} onChange={(e) => setSalaryModalStaff({ ...salaryModalStaff, allowances: Number(e.target.value) })} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold text-foreground" />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Deductions (PKR)</span>
                    <input type="number" min="0" value={salaryModalStaff.deductions} onChange={(e) => setSalaryModalStaff({ ...salaryModalStaff, deductions: Number(e.target.value) })} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold text-foreground" />
                  </label>
                </div>
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-4 flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-600">Net Salary</span>
                  <span className="text-xl font-black text-emerald-600">PKR {Math.max(0, salaryModalStaff.basicSalary + salaryModalStaff.allowances - salaryModalStaff.deductions).toLocaleString('en-PK')}</span>
                </div>
                <p className="text-[10px] text-muted-foreground">A salary payment and its expense ledger entry will be saved together. The same employee cannot be paid twice for the same month.</p>
              </div>
              <div className="p-5 border-t border-border flex justify-end gap-2">
                <button onClick={() => setSalaryModalStaff(null)} disabled={processingSalary} className="px-4 py-2.5 rounded-xl border border-border text-xs font-bold text-muted-foreground hover:bg-muted disabled:opacity-50">Cancel</button>
                <button onClick={() => void handlePaySalary()} disabled={processingSalary || salaryModalStaff.basicSalary + salaryModalStaff.allowances <= 0 || salaryModalStaff.deductions > salaryModalStaff.basicSalary + salaryModalStaff.allowances} className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black flex items-center gap-2 disabled:opacity-50">
                  {processingSalary ? <Loader2 size={14} className="animate-spin" /> : <DollarSign size={14} />}
                  {processingSalary ? 'Processing…' : 'Confirm Salary Payment'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
