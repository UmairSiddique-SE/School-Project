import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import {
  CheckCircle, XCircle, Clock, Calendar, Users, Save, Download, Search,
  ChevronLeft, ChevronRight, AlertCircle, CheckSquare, XSquare, Timer,
  FileText, RotateCcw, X, ShieldCheck, RefreshCw, Printer, Sparkles,
  BookOpen, Plus
} from 'lucide-react';
import apiClient, { buildTenantPath } from '@/api/apiClient';
import { toast } from 'sonner';
import Modal from '@/component/ui/Modal';

interface Student {
  id: string;
  name: string;
  rollNo: string;
  admissionNo: string;
  sectionId?: string;
  photo?: string;
}

interface AttendanceRecord {
  studentId: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'LEAVE' | null;
  remarks?: string;
}

interface ClassSection {
  id: string;
  name: string;
  classId: string;
  className: string;
  totalStudents: number;
}

const STATUS_OPTIONS = [
  {
    value: 'PRESENT' as const,
    label: 'Present',
    icon: CheckCircle,
    color: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30 hover:bg-emerald-500/25',
    activeBg: 'bg-emerald-600 text-white border-emerald-600 shadow-sm shadow-emerald-600/30',
  },
  {
    value: 'ABSENT' as const,
    label: 'Absent',
    icon: XCircle,
    color: 'bg-rose-500/15 text-rose-500 border-rose-500/30 hover:bg-rose-500/25',
    activeBg: 'bg-rose-600 text-white border-rose-600 shadow-sm shadow-rose-600/30',
  },
  {
    value: 'LATE' as const,
    label: 'Late',
    icon: Clock,
    color: 'bg-amber-500/15 text-amber-500 border-amber-500/30 hover:bg-amber-500/25',
    activeBg: 'bg-amber-600 text-white border-amber-600 shadow-sm shadow-amber-600/30',
  },
  {
    value: 'LEAVE' as const,
    label: 'Leave',
    icon: Timer,
    color: 'bg-sky-500/15 text-sky-500 border-sky-500/30 hover:bg-sky-500/25',
    activeBg: 'bg-sky-600 text-white border-sky-600 shadow-sm shadow-sky-600/30',
  },
];

export default function Attendance() {
  const { user } = useAuth();
  const schoolSlug = user?.schoolSlug || 'school';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sectionIdParam = searchParams.get('sectionId');

  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<Record<string, AttendanceRecord>>({});
  const [loading, setLoading] = useState(false);
  const [classesLoading, setClassesLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [selectedClass, setSelectedClass] = useState<string>(sectionIdParam || '');
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  });
  const [searchQuery, setSearchQuery] = useState('');

  const [showRemarks, setShowRemarks] = useState<string | null>(null);
  const [remarksText, setRemarksText] = useState('');
  const rosterRequest = useRef(0);

  // Fetch real classes from API
  const fetchClasses = useCallback(async () => {
    setClassesLoading(true);
    try {
      const res = await apiClient.get('/classes/sections');
      const extracted: ClassSection[] = Array.isArray(res.data)
        ? res.data.map((section: any) => ({
            id: section.id,
            name: section.name,
            classId: section.classId,
            className: section.className || section.class?.name || '',
            totalStudents: Number(section.studentCount || 0),
          }))
        : [];
      setClasses(extracted);
      setSelectedClass((current) => {
        if (sectionIdParam && extracted.some((section) => section.id === sectionIdParam)) return sectionIdParam;
        if (current && extracted.some((section) => section.id === current)) return current;
        return extracted[0]?.id || '';
      });
      if (!extracted.length) {
        setStudents([]);
        setAttendance({});
      }
    } catch (err) {
      setClasses([]);
      setStudents([]);
      setAttendance({});
      toast.error((err as any)?.response?.data?.message || 'Could not load school sections. Please refresh and try again.');
    } finally {
      setClassesLoading(false);
    }
  }, [sectionIdParam]);

  useEffect(() => {
    void fetchClasses();
  }, [fetchClasses]);

  const loadStudentsForClass = useCallback(async (sectionId: string) => {
    if (!sectionId) return;
    const requestId = ++rosterRequest.current;
    setLoading(true);
    try {
      const res = await apiClient.get(`/attendance/section/${sectionId}?date=${selectedDate}`);
      if (requestId !== rosterRequest.current) return;
      const studentsData: Student[] = Array.isArray(res.data?.students) ? [...res.data.students].sort((a, b) => String(a.rollNo || '').localeCompare(String(b.rollNo || ''), undefined, { numeric: true, sensitivity: 'base' })) : [];
      setStudents(studentsData);

      const initialAttendance: Record<string, AttendanceRecord> = {};
      studentsData.forEach((student: Student) => {
        const existingRecord = res.data?.records?.find((r: any) => r.studentId === student.id);
        initialAttendance[student.id] = {
          studentId: student.id,
          status: existingRecord?.status ?? null,
          remarks: existingRecord?.remarks || '',
        };
      });
      setAttendance(initialAttendance);
    } catch (err: any) {
      if (requestId !== rosterRequest.current) return;
      setStudents([]);
      setAttendance({});
      toast.error(err?.response?.data?.message || 'Could not load attendance for this section and date.');
    } finally {
      if (requestId === rosterRequest.current) setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    if (selectedClass) {
      void loadStudentsForClass(selectedClass);
    }
  }, [selectedClass, loadStudentsForClass]);

  const handleStatusChange = (studentId: string, status: 'PRESENT' | 'ABSENT' | 'LATE' | 'LEAVE') => {
    setAttendance((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        status,
      },
    }));
  };

  const handleBulkStatus = (status: 'PRESENT' | 'ABSENT' | 'LATE' | 'LEAVE') => {
    const updated = { ...attendance };
    Object.keys(updated).forEach((studentId) => {
      updated[studentId] = {
        ...updated[studentId],
        status,
      };
    });
    setAttendance(updated);
    toast.success(`Marked all students as ${status}`);
  };

  const handleSave = async () => {
    if (!selectedClass) {
      toast.error('Please select a class section first');
      return;
    }
    if (students.length === 0) {
      toast.error('No students in this section to save attendance for');
      return;
    }
    setSaving(true);
    try {
      const records = Object.values(attendance).filter((record) => Boolean(record.status));
      if (!records.length) {
        toast.error('Please mark at least one student before saving attendance.');
        return;
      }
      await apiClient.post('/attendance/mark', {
        sectionId: selectedClass,
        date: selectedDate,
        records,
      });
      toast.success('Attendance records saved successfully!');
      await loadStudentsForClass(selectedClass);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRemarks = () => {
    if (showRemarks) {
      setAttendance((prev) => ({
        ...prev,
        [showRemarks]: {
          ...prev[showRemarks],
          remarks: remarksText,
        },
      }));
      setShowRemarks(null);
      setRemarksText('');
      toast.success('Student remark recorded');
    }
  };

  const shiftDate = (days: number) => {
    const [year, month, day] = selectedDate.split('-').map(Number);
    const d = new Date(year, month - 1, day);
    d.setDate(d.getDate() + days);
    setSelectedDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  };

  const stats = useMemo(() => {
    const total = students.length;
    const present = Object.values(attendance).filter((r) => r.status === 'PRESENT').length;
    const absent = Object.values(attendance).filter((r) => r.status === 'ABSENT').length;
    const late = Object.values(attendance).filter((r) => r.status === 'LATE').length;
    const leave = Object.values(attendance).filter((r) => r.status === 'LEAVE').length;
    return { total, present, absent, late, leave };
  }, [students, attendance]);

  const attendancePercentage = stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0;

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.rollNo?.toLowerCase().includes(q) ||
        s.admissionNo?.toLowerCase().includes(q)
    );
  }, [students, searchQuery]);

  const selectedClassData = classes.find((c) => c.id === selectedClass);

  const exportCsv = () => {
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredStudents.map((s) => {
      const rec = attendance[s.id] || { status: 'UNMARKED', remarks: '' };
      return [s.rollNo || '', s.name, s.admissionNo || '', rec.status || 'UNMARKED', rec.remarks || ''].map(escape).join(',');
    });
    const csv = ['Roll No,Student Name,Admission No,Status,Remarks', ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `Attendance_${selectedClassData?.className || 'Class'}_${selectedDate}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success('Attendance sheet exported');
  };

  const printAttendanceSheet = () => {
    if (students.length === 0) {
      toast.info('No students in this section to print');
      return;
    }
    const popup = window.open('', '_blank', 'width=950,height=850');
    if (!popup) {
      toast.error('Please allow pop-ups to print the attendance sheet.');
      return;
    }

    const schoolName = user?.schoolName || 'EduSphere Model High School';
    const className = selectedClassData ? `${selectedClassData.className} — Section ${selectedClassData.name}` : 'General Class';
    const formattedDate = new Date(selectedDate).toLocaleDateString('en-PK', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    const statusBadge = (st: string) => {
      switch (st) {
        case 'PRESENT':
          return '<span style="background:#dcfce7;color:#166534;font-weight:800;padding:3px 8px;border-radius:4px;font-size:10px;">PRESENT</span>';
        case 'ABSENT':
          return '<span style="background:#fee2e2;color:#991b1b;font-weight:800;padding:3px 8px;border-radius:4px;font-size:10px;">ABSENT</span>';
        case 'LATE':
          return '<span style="background:#fef3c7;color:#92400e;font-weight:800;padding:3px 8px;border-radius:4px;font-size:10px;">LATE</span>';
        case 'LEAVE':
          return '<span style="background:#e0e7ff;color:#3730a3;font-weight:800;padding:3px 8px;border-radius:4px;font-size:10px;">LEAVE</span>';
        default:
          return '<span style="background:#f1f5f9;color:#475569;font-weight:800;padding:3px 8px;border-radius:4px;font-size:10px;">UNMARKED</span>';
      }
    };

    const rowsHtml = filteredStudents.map((s, idx) => {
      const rec = attendance[s.id] || { status: 'UNMARKED', remarks: '' };
      return `
        <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
          <td style="padding: 6px 8px; text-align: center; color: #64748b;">${idx + 1}</td>
          <td style="padding: 6px 8px; font-weight: 700; color: #0f172a;">${s.name}</td>
          <td style="padding: 6px 8px; font-family: monospace; font-size: 10px;">${s.admissionNo || '—'}</td>
          <td style="padding: 6px 8px; font-family: monospace; font-size: 10px; text-align: center;">${s.rollNo || (idx + 1)}</td>
          <td style="padding: 6px 8px; text-align: center;">${statusBadge(rec.status || 'UNMARKED')}</td>
          <td style="padding: 6px 8px; color: #64748b; font-size: 10px;">${rec.remarks || '—'}</td>
        </tr>
      `;
    }).join('');

    popup.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Daily Attendance — ${className} — ${selectedDate}</title>
        <style>
          @page { size: portrait; margin: 10mm; }
          * { box-sizing: border-box; }
          body { font-family: 'Segoe UI', Tahoma, sans-serif; margin: 0; padding: 20px; color: #0f172a; background: #fff; }
          .header { text-align: center; border-bottom: 2px solid #0c4a6e; padding-bottom: 12px; margin-bottom: 14px; }
          .school-title { font-size: 22px; font-weight: 900; color: #0c4a6e; text-transform: uppercase; }
          .report-subtitle { font-size: 13px; font-weight: 800; color: #0891b2; text-transform: uppercase; letter-spacing: 1.5px; margin-top: 4px; }
          .meta { font-size: 11px; color: #64748b; margin-top: 4px; }
          .stats-grid { display: flex; gap: 10px; margin-top: 14px; margin-bottom: 14px; }
          .stat-card { flex: 1; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; text-align: center; background: #f8fafc; }
          .stat-val { font-size: 18px; font-weight: 900; color: #0f172a; margin-top: 2px; }
          .stat-lbl { font-size: 9px; font-weight: 800; text-transform: uppercase; color: #64748b; letter-spacing: 0.5px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th { background: #0c4a6e; color: #fff; font-size: 10px; font-weight: 800; text-transform: uppercase; padding: 8px 6px; letter-spacing: 0.5px; }
          @media print {
            body { padding: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="no-print" style="margin-bottom: 15px; display: flex; justify-content: space-between; align-items: center; background: #f8fafc; padding: 10px; border-radius: 8px;">
          <span style="font-size: 12px; color: #64748b; font-weight: 600;">Official Attendance Roster Preview</span>
          <button onclick="window.print()" style="padding: 8px 18px; background: #0c4a6e; color: #fff; border: none; border-radius: 6px; font-weight: bold; cursor: pointer;">
            🖨️ Print Attendance Sheet
          </button>
        </div>

        <div class="header">
          <div class="school-title">${schoolName}</div>
          <div class="report-subtitle">Official Daily Class Attendance Register</div>
          <div class="meta">Class: <strong>${className}</strong> &nbsp;|&nbsp; Date: <strong>${formattedDate}</strong></div>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-lbl">Enrolled</div>
            <div class="stat-val">${stats.total}</div>
          </div>
          <div class="stat-card" style="border-color: #86efac; background: #f0fdf4;">
            <div class="stat-lbl" style="color: #166534;">Present</div>
            <div class="stat-val" style="color: #166534;">${stats.present}</div>
          </div>
          <div class="stat-card" style="border-color: #fca5a5; background: #fef2f2;">
            <div class="stat-lbl" style="color: #991b1b;">Absent</div>
            <div class="stat-val" style="color: #991b1b;">${stats.absent}</div>
          </div>
          <div class="stat-card">
            <div class="stat-lbl">Late / Leave</div>
            <div class="stat-val">${stats.late + stats.leave}</div>
          </div>
          <div class="stat-card" style="border-color: #7dd3fc; background: #f0f9ff;">
            <div class="stat-lbl" style="color: #0369a1;">Attendance Rate</div>
            <div class="stat-val" style="color: #0369a1;">${attendancePercentage}%</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 5%;">#</th>
              <th style="text-align: left; width: 35%;">Student Name</th>
              <th style="text-align: left; width: 18%;">Admission No</th>
              <th style="text-align: center; width: 12%;">Roll No</th>
              <th style="text-align: center; width: 15%;">Status</th>
              <th style="text-align: left; width: 15%;">Remarks</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div style="display: flex; justify-content: space-between; margin-top: 60px; font-size: 11px; font-weight: 700; color: #475569;">
          <div style="width: 28%; text-align: center; border-top: 1.5px solid #94a3b8; padding-top: 6px;">Class Incharge / Teacher</div>
          <div style="width: 28%; text-align: center; border-top: 1.5px solid #94a3b8; padding-top: 6px;">Discipline / Attendance Officer</div>
          <div style="width: 28%; text-align: center; border-top: 1.5px solid #94a3b8; padding-top: 6px;">Principal / Headmaster</div>
        </div>

        <script>
          window.onload = function() { setTimeout(function() { window.print(); }, 500); };
        </script>
      </body>
      </html>
    `);
    popup.document.close();
  };

  return (
    <div className="space-y-6 max-w-screen-2xl mx-auto pb-16">
      {/* ─── Top Banner ────────────────────────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <ShieldCheck size={12} /> Live Roll Call
            </span>
            <span className="text-xs text-slate-500 dark:text-muted-foreground">
              {selectedClassData ? `• ${selectedClassData.className} — ${selectedClassData.name}` : ''}
            </span>
          </div>
          <h1 className="text-3xl font-black text-foreground tracking-tight">Attendance Center</h1>
          <p className="text-sm text-slate-500 dark:text-muted-foreground mt-1">
            Mark daily student presence, log leave reasons, and generate compliance sheets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {students.length > 0 && (
            <>
              <button
                onClick={() => handleBulkStatus('PRESENT')}
                className="px-3.5 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-500/20 transition-all active:scale-95"
              >
                <CheckSquare size={14} /> All Present
              </button>
              <button
                onClick={() => handleBulkStatus('ABSENT')}
                className="px-3.5 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 text-xs font-bold flex items-center gap-1.5 hover:bg-rose-500/20 transition-all active:scale-95"
              >
                <XSquare size={14} /> All Absent
              </button>
              <button
                onClick={exportCsv}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-card text-foreground text-xs font-bold flex items-center gap-1.5 hover:bg-accent transition-all active:scale-95"
              >
                <Download size={14} /> Export CSV
              </button>
              <button
                onClick={printAttendanceSheet}
                className="px-3.5 py-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-xs font-bold flex items-center gap-1.5 hover:bg-cyan-500/20 transition-all active:scale-95"
              >
                <Printer size={14} /> Print Sheet
              </button>
            </>
          )}

          <button
            onClick={handleSave}
            disabled={saving || students.length === 0}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-emerald-600/20 transition-all active:scale-95 disabled:opacity-50"
          >
            {saving ? <Clock size={15} className="animate-spin" /> : <Save size={15} />}
            {saving ? 'Saving...' : 'Save Attendance'}
          </button>
        </div>
      </div>

      {/* ─── Metric Stat Cards ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            label: 'Enrolled Students',
            value: stats.total,
            icon: Users,
            gradient: 'from-cyan-500/[0.05] via-white to-card',
            border: 'border-violet-500/25 hover:border-violet-500/50',
            glow: 'bg-violet-500/15 group-hover:bg-violet-500/25',
            iconBox: 'bg-cyan-500/10 text-cyan-600 dark:text-violet-400 border-violet-500/25',
            labelColor: 'text-violet-600 dark:text-violet-400',
            dotColor: 'bg-violet-500',
            dotPing: 'bg-violet-400',
            shadow: 'shadow-violet-500/[0.04] hover:shadow-violet-500/15',
            subtitle: 'In this section',
          },
          {
            label: 'Present',
            value: stats.present,
            icon: CheckCircle,
            gradient: 'from-emerald-500/[0.08] via-card/70 to-card',
            border: 'border-emerald-500/25 hover:border-emerald-500/50',
            glow: 'bg-emerald-500/15 group-hover:bg-emerald-500/25',
            iconBox: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
            labelColor: 'text-emerald-600 dark:text-emerald-400',
            dotColor: 'bg-emerald-500',
            dotPing: 'bg-emerald-400',
            shadow: 'shadow-emerald-500/[0.04] hover:shadow-emerald-500/15',
            subtitle: `${attendancePercentage}% turn-out`,
          },
          {
            label: 'Absent',
            value: stats.absent,
            icon: XCircle,
            gradient: 'from-rose-500/[0.08] via-card/70 to-card',
            border: 'border-rose-500/25 hover:border-rose-500/50',
            glow: 'bg-rose-500/15 group-hover:bg-rose-500/25',
            iconBox: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25',
            labelColor: 'text-rose-600 dark:text-rose-400',
            dotColor: 'bg-rose-500',
            dotPing: 'bg-rose-400',
            shadow: 'shadow-rose-500/[0.04] hover:shadow-rose-500/15',
            subtitle: 'Unexcused',
          },
          {
            label: 'Late Entry',
            value: stats.late,
            icon: Clock,
            gradient: 'from-amber-500/[0.08] via-card/70 to-card',
            border: 'border-amber-500/25 hover:border-amber-500/50',
            glow: 'bg-amber-500/15 group-hover:bg-amber-500/25',
            iconBox: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25',
            labelColor: 'text-amber-600 dark:text-amber-400',
            dotColor: 'bg-amber-500',
            dotPing: 'bg-amber-400',
            shadow: 'shadow-amber-500/[0.04] hover:shadow-amber-500/15',
            subtitle: 'After bell',
          },
          {
            label: 'Approved Leave',
            value: stats.leave,
            icon: Timer,
            gradient: 'from-cyan-500/[0.08] via-card/70 to-card',
            border: 'border-cyan-500/25 hover:border-cyan-500/50',
            glow: 'bg-cyan-500/15 group-hover:bg-cyan-500/25',
            iconBox: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/25',
            labelColor: 'text-cyan-600 dark:text-cyan-400',
            dotColor: 'bg-cyan-500',
            dotPing: 'bg-cyan-400',
            shadow: 'shadow-cyan-500/[0.04] hover:shadow-cyan-500/15',
            subtitle: 'With notice',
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
                <h4 className="mt-2 text-2xl sm:text-3xl font-black text-foreground tracking-tight">{value}</h4>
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

      {/* ─── Filter & Date Control Bar ────────────────────────────────────────── */}
      <div className="p-4 rounded-2xl bg-card border border-border/80 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Section dropdown */}
          {classes.length > 0 ? (
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-background text-foreground text-xs font-bold outline-none focus:border-primary"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.className} — {c.name} ({c.totalStudents} students)
                </option>
              ))}
            </select>
          ) : (
            <button
              onClick={() => navigate(buildTenantPath('/classes', schoolSlug))}
              className="px-3 py-1.5 rounded-xl border border-dashed border-primary text-primary text-xs font-bold flex items-center gap-1.5"
            >
              <Plus size={14} /> Create Section in Classes
            </button>
          )}

          {/* Date Selector with Next / Prev */}
          <div className="flex items-center gap-1 bg-background border border-border rounded-xl p-1">
            <button
              onClick={() => shiftDate(-1)}
              className="p-1.5 rounded-lg hover:bg-accent text-slate-500 dark:text-muted-foreground hover:text-slate-900 dark:text-foreground"
              title="Previous Day"
            >
              <ChevronLeft size={16} />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-2 py-0.5 bg-transparent text-xs font-bold text-foreground outline-none cursor-pointer"
            />
            <button
              onClick={() => shiftDate(1)}
              className="p-1.5 rounded-lg hover:bg-accent text-slate-500 dark:text-muted-foreground hover:text-slate-900 dark:text-foreground"
              title="Next Day"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <button
            onClick={() => {
              const now = new Date();
              setSelectedDate(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`);
            }}
            className="px-3 py-1.5 rounded-xl border border-border bg-accent/40 hover:bg-accent text-xs font-semibold text-slate-900 dark:text-foreground"
          >
            Today
          </button>
        </div>

        {/* Search */}
        <div className="relative md:w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student or roll no..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-background text-xs text-foreground outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* ─── Student Roll Call Table or Empty State ────────────────────────────── */}
      {classesLoading || loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-3">
          <Clock size={36} className="animate-spin text-primary" />
          <p className="text-xs text-slate-500 dark:text-muted-foreground font-semibold">Loading class roster from database...</p>
        </div>
      ) : classes.length === 0 ? (
        <div className="py-20 rounded-2xl border border-dashed border-border bg-card/50 text-center p-8">
          <BookOpen size={46} className="mx-auto text-slate-500 dark:text-muted-foreground/30 mb-3" />
          <h3 className="font-bold text-lg text-slate-900 dark:text-foreground">No Academic Classes Found</h3>
          <p className="text-xs text-slate-500 dark:text-muted-foreground mt-1 max-w-md mx-auto">
            Your school database does not have any classes or sections registered yet. Create your first academic class to start recording attendance.
          </p>
          <button
            onClick={() => navigate(`/${schoolSlug}/classes`)}
            className="mt-4 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus size={14} /> Setup Classes & Sections
          </button>
        </div>
      ) : students.length === 0 ? (
        <div className="py-20 rounded-2xl border border-dashed border-border bg-card/50 text-center p-8">
          <Users size={46} className="mx-auto text-slate-500 dark:text-muted-foreground/30 mb-3" />
          <h3 className="font-bold text-lg text-slate-900 dark:text-foreground">No Students in this Section</h3>
          <p className="text-xs text-slate-500 dark:text-muted-foreground mt-1 max-w-md mx-auto">
            There are currently no students enrolled in {selectedClassData?.className} — {selectedClassData?.name}. Enroll students to record daily roll call.
          </p>
          <button
            onClick={() => navigate(buildTenantPath('/students', schoolSlug))}
            className="mt-4 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus size={14} /> Enroll Students
          </button>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="py-16 rounded-2xl border border-dashed border-border bg-card/50 text-center p-8">
          <Search size={40} className="mx-auto text-slate-500 dark:text-muted-foreground/30 mb-2" />
          <h3 className="font-bold text-slate-900 dark:text-foreground">No matching students</h3>
          <p className="text-xs text-slate-500 dark:text-muted-foreground mt-1">Try adjusting your search query.</p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
          <div className="bg-gradient-to-r from-cyan-500 via-sky-500 to-blue-600 px-6 py-4 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <CheckSquare size={18} />
              <span className="font-bold text-sm sm:text-base">Daily Attendance Roster & Student Roll Call</span>
            </div>
            <span className="bg-white dark:bg-slate-900/20 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">{filteredStudents.length} Students</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-accent/40 border-b border-border">
                  <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-muted-foreground">
                    Roll
                  </th>
                  <th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-muted-foreground">
                    Student Name
                  </th>
                  <th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-muted-foreground">
                    Admission No
                  </th>
                  <th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-muted-foreground text-center">
                    Attendance Status
                  </th>
                  <th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-muted-foreground text-right">
                    Remarks
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredStudents.map((s) => {
                  const record = attendance[s.id] || { studentId: s.id, status: null, remarks: '' };
                  return (
                    <tr key={s.id} className="hover:bg-accent/30 transition-colors duration-150">
                      <td className="px-5 py-3.5 text-xs font-mono font-bold text-slate-900 dark:text-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          {s.rollNo || '—'}
                          {record.status && <CheckCircle size={14} className="text-emerald-500" aria-label="Attendance marked" />}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center font-bold text-xs">
                            {s.name ? s.name.charAt(0).toUpperCase() : 'S'}
                          </div>
                          <p className="text-xs font-bold text-slate-900 dark:text-foreground">{s.name}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-mono text-slate-500 dark:text-muted-foreground">
                        {s.admissionNo || '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          {!record.status && <span className="mr-1 text-[10px] font-semibold text-muted-foreground">Not marked</span>}
                          {STATUS_OPTIONS.map((opt) => {
                            const isSelected = record.status === opt.value;
                            const Icon = opt.icon;
                            return (
                              <button
                                key={opt.value}
                                onClick={() => handleStatusChange(s.id, opt.value)}
                                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all duration-150 active:scale-95 ${
                                  isSelected ? opt.activeBg : opt.color
                                }`}
                                title={opt.label}
                              >
                                <Icon size={14} />
                                <span className="hidden sm:inline">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          onClick={() => {
                            setShowRemarks(s.id);
                            setRemarksText(record.remarks || '');
                          }}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ml-auto transition-all ${
                            record.remarks
                              ? 'border-primary/40 bg-primary/10 text-primary'
                              : 'border-border text-slate-500 dark:text-muted-foreground hover:bg-accent'
                          }`}
                        >
                          <FileText size={13} />
                          <span>{record.remarks ? 'Remarked' : 'Add note'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── Remarks Modal ─────────────────────────────────────────────────────── */}
      <Modal isOpen={Boolean(showRemarks)} onClose={() => setShowRemarks(null)} maxWidth="max-w-md">
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-foreground">Student Daily Remark</h3>
            <button onClick={() => setShowRemarks(null)} className="p-1 rounded-lg hover:bg-accent text-slate-500 dark:text-muted-foreground">
              <X size={18} />
            </button>
          </div>
          <textarea
            rows={4}
            value={remarksText}
            onChange={(e) => setRemarksText(e.target.value)}
            placeholder="e.g. Medical excuse provided, late due to transport..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-background text-xs text-foreground outline-none focus:border-primary resize-none"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={() => setShowRemarks(null)}
              className="px-4 py-2 rounded-xl border border-border text-xs font-semibold hover:bg-accent"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveRemarks}
              className="px-5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90"
            >
              Save Remark
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
