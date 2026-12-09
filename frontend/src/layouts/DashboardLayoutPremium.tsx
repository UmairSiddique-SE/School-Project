import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Activity, Award, BarChart3, Bell, BookOpen, BriefcaseBusiness, Building2, Bus, CalendarDays, CheckCircle2, ChevronDown, ClipboardCheck, CreditCard, GraduationCap, LayoutDashboard, LockKeyhole, LogOut, Megaphone, Menu, NotebookTabs, PanelLeftClose, PanelLeftOpen, Search, Settings, ShieldCheck, School, UserRound, UsersRound, WalletCards, X, FileText, MessageCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import apiClient from '@/api/apiClient';
import ThemeToggle from '@/components/ThemeToggle';
import type { UserRole } from '@/context/AuthContext';
import { SchoolAlertBanner } from '@/components/SchoolAlertBanner';

interface NavItem { label: string; path: string; icon: React.ComponentType<{ size?: number; strokeWidth?: number }>; roles: UserRole[] }
interface NavGroup { label: string; items: NavItem[] }

const NAV: NavGroup[] = [
  { label: 'Overview', items: [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['SCHOOL_ADMIN', 'TEACHER', 'IT_ADMIN', 'ACCOUNTANT', 'HR_MANAGER', 'RECEPTIONIST', 'LIBRARIAN'] },
    { label: 'Overview', path: '/student-portal', icon: GraduationCap, roles: ['STUDENT'] },
  ] },
  { label: 'People', items: [
    { label: 'Students', path: '/students', icon: GraduationCap, roles: ['SCHOOL_ADMIN', 'TEACHER', 'IT_ADMIN', 'RECEPTIONIST'] },
    { label: 'Teachers', path: '/teachers', icon: UserRound, roles: ['SCHOOL_ADMIN', 'IT_ADMIN', 'HR_MANAGER'] },
    { label: 'Parents', path: '/parents', icon: UsersRound, roles: ['SCHOOL_ADMIN', 'RECEPTIONIST'] },
    { label: 'Staff', path: '/staff', icon: BriefcaseBusiness, roles: ['SCHOOL_ADMIN', 'IT_ADMIN', 'HR_MANAGER', 'ACCOUNTANT'] },
  ] },
  { label: 'Academics', items: [
    { label: 'Classes & Subjects', path: '/classes', icon: BookOpen, roles: ['SCHOOL_ADMIN', 'TEACHER'] },
    { label: 'Homework', path: '/homework', icon: FileText, roles: ['SCHOOL_ADMIN', 'TEACHER'] },
    { label: 'Google Classroom', path: '/google-classroom', icon: GraduationCap, roles: ['SCHOOL_ADMIN', 'TEACHER'] },
    { label: 'Exams & Results', path: '/exams', icon: ClipboardCheck, roles: ['SCHOOL_ADMIN', 'TEACHER'] },
    { label: 'Question Bank', path: '/question-bank', icon: BookOpen, roles: ['SCHOOL_ADMIN', 'TEACHER'] },
    { label: 'Timetable', path: '/timetable', icon: CalendarDays, roles: ['SCHOOL_ADMIN', 'TEACHER'] },
    { label: 'Attendance', path: '/student-portal/attendance', icon: CheckCircle2, roles: ['STUDENT'] },
    { label: 'Homework', path: '/student-portal/homework', icon: BookOpen, roles: ['STUDENT'] },
    { label: 'Timetable', path: '/student-portal/timetable', icon: CalendarDays, roles: ['STUDENT'] },
    { label: 'Exams', path: '/student-portal/exams', icon: Award, roles: ['STUDENT'] },
    { label: 'Question Papers', path: '/student-portal/papers', icon: ClipboardCheck, roles: ['STUDENT'] },
    { label: 'Results & Marks', path: '/student-portal/results', icon: Award, roles: ['STUDENT'] },
  ] },
  { label: 'Daily Operations', items: [
    { label: 'Operations Hub', path: '/daily-operations', icon: Activity, roles: ['SCHOOL_ADMIN', 'TEACHER', 'IT_ADMIN', 'HR_MANAGER', 'RECEPTIONIST', 'LIBRARIAN'] },
    { label: 'Attendance', path: '/attendance', icon: NotebookTabs, roles: ['SCHOOL_ADMIN', 'TEACHER', 'HR_MANAGER'] },
    { label: 'Leave Management', path: '/leave-management', icon: CalendarDays, roles: ['SCHOOL_ADMIN', 'HR_MANAGER', 'TEACHER', 'ACCOUNTANT', 'IT_ADMIN', 'RECEPTIONIST', 'LIBRARIAN'] },
    { label: 'Payroll', path: '/payroll', icon: WalletCards, roles: ['SCHOOL_ADMIN', 'HR_MANAGER', 'ACCOUNTANT'] },
    { label: 'Messages', path: '/communication', icon: MessageCircle, roles: ['SCHOOL_ADMIN', 'TEACHER'] },
    { label: 'Fees & Finance', path: '/finance', icon: WalletCards, roles: ['SCHOOL_ADMIN', 'ACCOUNTANT'] },
    { label: 'Notice Board', path: '/notices', icon: Bell, roles: ['SCHOOL_ADMIN', 'TEACHER', 'IT_ADMIN', 'ACCOUNTANT', 'HR_MANAGER', 'RECEPTIONIST', 'LIBRARIAN'] },
    { label: 'Transport', path: '/transport', icon: Bus, roles: ['SCHOOL_ADMIN', 'TEACHER', 'RECEPTIONIST'] },
    { label: 'Fee Portal', path: '/student-portal/fees', icon: WalletCards, roles: ['STUDENT'] },
    { label: 'Notices', path: '/student-portal/notices', icon: Megaphone, roles: ['STUDENT'] },
  ] },
  { label: 'Insights', items: [
    { label: 'Reports', path: '/reports', icon: BarChart3, roles: ['SCHOOL_ADMIN', 'TEACHER', 'ACCOUNTANT', 'HR_MANAGER'] },
    { label: 'Notifications', path: '/notifications', icon: Bell, roles: ['SCHOOL_ADMIN', 'TEACHER', 'IT_ADMIN', 'ACCOUNTANT', 'HR_MANAGER', 'RECEPTIONIST', 'LIBRARIAN'] },
    { label: 'Notifications', path: '/student-portal/notifications', icon: Bell, roles: ['STUDENT'] },
  ] },
  { label: 'Account', items: [
    { label: 'My Profile', path: '/student-portal/profile', icon: UserRound, roles: ['STUDENT'] },
  ] },
  { label: 'Administration', items: [
    { label: 'Subscription', path: '/subscription', icon: CreditCard, roles: ['SCHOOL_ADMIN'] },
    { label: 'Buildings', path: '/buildings', icon: Building2, roles: ['SCHOOL_ADMIN'] },
    { label: 'Settings', path: '/settings', icon: Settings, roles: ['SCHOOL_ADMIN'] },
    { label: 'WhatsApp Integration', path: '/whatsapp-settings', icon: MessageCircle, roles: ['SCHOOL_ADMIN'] },
  ] },
];

const roleLabel = (role?: UserRole | null) => role ? role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'User';

export const DashboardLayoutPremium: React.FC = () => {
  const { user, logout } = useAuth();
  const { schoolSlug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [schoolBrand, setSchoolBrand] = useState<{ name?: string; logoUrl?: string } | null>(null);

  const role = user?.role ?? 'SCHOOL_ADMIN';
  const base = schoolSlug ? `/${schoolSlug}` : '';
  const home = role === 'STUDENT' ? '/student-portal' : '/dashboard';
  const pending = role === 'SCHOOL_ADMIN' && user?.activationStatus === 'PAYMENT_PENDING';
  const freeRoutes = ['/dashboard', '/subscription', '/settings'];
  const groups = useMemo(() => NAV.map((group) => ({ ...group, items: group.items.filter((item) => item.roles.includes(role) && (!search.trim() || item.label.toLowerCase().includes(search.trim().toLowerCase()))) })).filter((group) => group.items.length), [role, search]);
  const pageLabel = useMemo(() => {
    const value = location.pathname.split('/').filter(Boolean).pop() || 'dashboard';
    return value === 'student-portal' ? 'Student LMS' : value.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }, [location.pathname]);
  const initials = (user?.name || 'U').split(' ').filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();

  useEffect(() => { setMobileOpen(false); setProfileOpen(false); setMobileSearchOpen(false); setSearch(''); }, [location.pathname]);

  useEffect(() => {
    let active = true;
    if (!schoolSlug) { setSchoolBrand(null); return () => { active = false; }; }
    apiClient.get(`/public/tenant/slug/${encodeURIComponent(schoolSlug)}`)
      .then((response) => { if (active) setSchoolBrand(response.data ?? null); })
      .catch(() => { if (active) setSchoolBrand(null); });
    return () => { active = false; };
  }, [schoolSlug]);

  const tenantName = schoolBrand?.name || user?.schoolName || schoolSlug?.replace(/-/g, ' ') || 'SchoolOS';
  const tenantLogo = schoolBrand?.logoUrl;

  const go = (path: string) => navigate(`${base}${path}`);
  const signOut = () => { logout(); navigate(schoolSlug ? `/${schoolSlug}/login` : '/school-login'); };

  return <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
    <AnimatePresence>{mobileOpen && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden" />}</AnimatePresence>
    <motion.aside animate={{ width: collapsed ? 78 : 272 }} transition={{ duration: .2 }} className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200 bg-white text-slate-900 shadow-md dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 md:static md:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-3 dark:border-slate-800">
        <button onClick={() => go(home)} className="flex min-w-0 items-center gap-3">
          {tenantLogo ? <img src={tenantLogo} alt={tenantName + " logo"} className="h-9 w-9 rounded-xl bg-white object-contain p-0.5 shadow-md shrink-0" /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-md"><School size={19} className="text-white" /></span>}
          {!collapsed && <span className="min-w-0 text-left"><span className="block max-w-[185px] truncate text-[14px] font-black tracking-tight text-slate-900 dark:text-slate-100">{tenantName}</span><span className="block text-[10px] text-muted-foreground font-semibold">School Portal</span></span>}
        </button>
        <button onClick={() => setCollapsed((value) => !value)} className="hidden h-8 w-8 items-center justify-center rounded-lg border border-border hover:bg-accent md:flex">{collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}</button>
        <button onClick={() => setMobileOpen(false)} className="rounded-lg p-2 hover:bg-accent md:hidden"><X size={18} /></button>
      </div>
      <nav className="scrollbar-thin flex-1 overflow-y-auto px-2.5 py-4">
        {groups.length === 0 ? <p className="px-3 py-5 text-center text-xs text-muted-foreground">No modules match “{search}”.</p> : groups.map((group) => <section key={group.label} className="mb-5"><p className={`mb-1.5 px-3 text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground/70 ${collapsed ? 'sr-only' : ''}`}>{group.label}</p><div className="space-y-1">{group.items.map((item) => { const target = `${base}${item.path}`; const active = location.pathname === target || (item.path !== '/dashboard' && item.path !== '/student-portal' && location.pathname.startsWith(`${target}/`)); const locked = pending && !freeRoutes.includes(item.path); const Icon = item.icon; return <NavLink key={item.path} to={target} onClick={(event) => { if (locked) event.preventDefault(); }} title={collapsed ? item.label : undefined} className={`group relative flex h-10 items-center rounded-xl transition-all ${collapsed ? 'justify-center' : 'gap-3 px-3'} ${active && !locked ? 'border border-cyan-300 bg-cyan-50 text-cyan-700 font-bold shadow-sm dark:border-cyan-900 dark:bg-cyan-950/60 dark:text-cyan-300' : locked ? 'cursor-not-allowed text-slate-300 dark:text-slate-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white'}`}><Icon size={17} strokeWidth={active ? 2.5 : 2} />{!collapsed && <span className="truncate text-[13px] font-semibold">{item.label}</span>}{!collapsed && locked && <LockKeyhole size={13} className="ml-auto" />}{collapsed && <span className="sidebar-tooltip">{item.label}{locked ? ' · Activate plan' : ''}</span>}</NavLink>; })}</div></section>)}
      </nav>
      <div className="shrink-0 border-t border-slate-100 p-2.5 dark:border-slate-800"><div className="rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900">{collapsed ? <button onClick={signOut} className="flex h-9 w-full items-center justify-center rounded-lg text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500"><LogOut size={17} /></button> : <div className="flex items-center gap-2.5"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 text-[11px] font-bold text-white">{initials}</div><div className="min-w-0 flex-1"><p className="truncate text-[12px] font-bold">{user?.name || 'User'}</p><p className="truncate text-[10px] text-muted-foreground">{roleLabel(role)}</p></div><button onClick={signOut} className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500"><LogOut size={15} /></button></div>}</div></div>
    </motion.aside>

    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <header className="shrink-0 border-b border-slate-200 bg-white/95 backdrop-blur-xl shadow-sm z-30 dark:border-slate-800 dark:bg-slate-950/95"><div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-3"><button onClick={() => setMobileOpen(true)} aria-label="Open navigation menu" className="rounded-xl border border-border p-2 hover:bg-accent md:hidden"><Menu size={18} /></button><button onClick={() => setMobileSearchOpen((value) => !value)} aria-label="Search modules" aria-expanded={mobileSearchOpen} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-accent dark:border-slate-700 dark:bg-slate-900 sm:hidden"><Search size={16} /></button><div className="hidden h-10 w-full max-w-xs items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 sm:flex dark:border-slate-700 dark:bg-slate-900"><Search size={15} className="text-muted-foreground" /><input aria-label="Search dashboard modules" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search modules..." className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100" /></div><div className="hidden min-w-0 items-center gap-2 text-xs text-muted-foreground lg:flex"><span className="truncate">{tenantName}</span><span>•</span><span className="font-semibold text-cyan-600">{pageLabel}</span></div></div>
        <div className="flex shrink-0 items-center gap-2">{<div className="hidden max-w-[220px] items-center gap-1.5 rounded-full border border-violet-500/20 bg-cyan-500/10 px-3 py-1.5 text-[11px] font-semibold text-cyan-600 xl:flex"><School size={12} /><span className="truncate">{tenantName}</span></div>}<ThemeToggle /><button onClick={() => go('/notifications')} title="Notifications" className="relative h-9 w-9 rounded-xl border border-slate-200 bg-white hover:bg-accent dark:border-slate-700 dark:bg-slate-900"><Bell size={16} /><span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-cyan-500" /></button>
          <div className="relative"><button onClick={() => setProfileOpen((value) => !value)} className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-1.5 pr-2 dark:border-slate-700 dark:bg-slate-900"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 text-[10px] font-bold text-white">{initials}</span><ChevronDown size={13} /></button><AnimatePresence>{profileOpen && <><div className="fixed inset-0 z-30" onClick={() => setProfileOpen(false)} /><motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="absolute right-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"><div className="border-b border-border p-4"><p className="truncate text-sm font-bold">{user?.name || 'User'}</p><p className="mt-0.5 truncate text-xs text-muted-foreground">{user?.email}</p><span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-500"><ShieldCheck size={12} />{roleLabel(role)}</span></div><div className="p-2">{role === 'SCHOOL_ADMIN' ? <button onClick={() => { setProfileOpen(false); go('/settings'); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs text-muted-foreground hover:bg-accent"><Settings size={14} />Settings</button> : role === 'STUDENT' ? <button onClick={() => { setProfileOpen(false); go('/student-portal'); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs text-muted-foreground hover:bg-accent"><UserRound size={14} />Student LMS</button> : <button onClick={() => { setProfileOpen(false); go('/teacher/classes'); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs text-muted-foreground hover:bg-accent"><UserRound size={14} />Teacher LMS</button>}<button onClick={() => { setProfileOpen(false); signOut(); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs text-rose-500 hover:bg-rose-500/10"><LogOut size={14} />Sign out</button></div></motion.div></>}</AnimatePresence></div>
        </div>
      </div>{mobileSearchOpen && <div className="absolute left-3 right-3 top-16 z-50 rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:hidden"><div className="flex items-center gap-2 px-2"><Search size={15} className="shrink-0 text-muted-foreground" /><input autoFocus aria-label="Search dashboard modules" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') setMobileSearchOpen(false); }} placeholder="Search modules..." className="h-10 min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100" /><button onClick={() => { setSearch(''); setMobileSearchOpen(false); }} aria-label="Clear search and close" className="rounded-lg p-2 text-muted-foreground hover:bg-accent"><X size={15} /></button></div></div>}{pending && <div className="flex items-center justify-between gap-3 border-t border-amber-500/20 bg-amber-500/10 px-4 py-2.5 text-[11px] text-amber-700 dark:text-amber-300 sm:px-6"><span><strong>Payment pending.</strong> Modules unlock after Super Admin approval.</span><button onClick={() => go('/subscription')} className="font-bold underline underline-offset-2">Review payment</button></div>}<SchoolAlertBanner /></header>
      <main className="scrollbar-thin flex-1 overflow-y-auto bg-slate-50/70 dark:bg-slate-950"><div className="min-h-full p-4 sm:p-6 lg:p-8 animate-fade-in">{pending && !freeRoutes.includes(location.pathname.replace(base, '')) ? <div className="mx-auto mt-10 max-w-2xl rounded-3xl border border-amber-500/20 bg-amber-500/5 p-8 text-center shadow-xl"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/10"><LockKeyhole size={25} className="text-amber-500" /></div><p className="mt-5 text-[10px] font-black uppercase tracking-[0.18em] text-amber-500">Activation pending</p><h1 className="mt-2 text-2xl font-black">Complete payment verification to unlock your school.</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">Your dashboard remains available while the Super Admin reviews your payment.</p><button onClick={() => go('/subscription')} className="mt-6 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-black text-white">Open Subscription</button></div> : <Outlet />}</div></main>
    </div>
  </div>;
};

export default DashboardLayoutPremium;

