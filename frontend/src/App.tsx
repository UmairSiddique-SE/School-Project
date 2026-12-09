import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense, type ReactNode } from "react";
import { ThemeProvider } from "@/context/ThemeContext";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { Toaster } from "sonner";
import DashboardLayout from "@/layouts/DashboardLayoutPremium";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import { SyncProvider } from "@/context/SyncContext";
import { OfflineSyncBanner } from "@/components/OfflineSyncBanner";

const LandingPage = lazy(() => import("@/pages/LandingPage"));
const PrivacyPolicyPage = lazy(() => import("@/pages/PrivacyPolicy"));
const TermsOfServicePage = lazy(() => import("@/pages/TermsOfService"));
const PortalSelector = lazy(() => import("@/pages/PortalSelector"));
const LoginPage = lazy(() => import("@/pages/Login"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Classes = lazy(() => import("@/pages/ClassesLive"));
const Students = lazy(() => import("@/pages/Students"));
const Teachers = lazy(() => import("@/pages/Teachers"));
const Parents = lazy(() => import("@/pages/Parents"));
const ParentPortal = lazy(() => import("@/pages/ParentPortal"));
const Finance = lazy(() => import("@/pages/Finance"));
const Settings = lazy(() => import("@/pages/Settings"));
const GoogleClassroom = lazy(() => import("@/pages/GoogleClassroom"));
const Staff = lazy(() => import("@/pages/Staff"));
const LeaveManagement = lazy(() => import("@/pages/LeaveManagement"));
const PayrollManagement = lazy(() => import("@/pages/PayrollManagement"));
const CommunicationInbox = lazy(() => import("@/components/CommunicationInbox"));
const QuestionBank = lazy(() => import("@/pages/QuestionBank"));
const WhatsAppSettings = lazy(() => import("@/pages/WhatsAppSettings"));
const Homework = lazy(() => import("@/pages/Homework"));
const Exams = lazy(() => import("@/pages/ExamsLive"));
const Timetable = lazy(() => import("@/pages/Timetable"));
const NoticeBoard = lazy(() => import("@/pages/NoticeBoard"));
const Transport = lazy(() => import("@/pages/Transport"));
const Reports = lazy(() => import("@/pages/Reports"));
const Subscription = lazy(() => import("@/pages/Subscription"));
const AttendanceLive = lazy(() => import("@/pages/Attendance"));
const Notifications = lazy(() => import("@/pages/Notifications"));
const DailyOperations = lazy(() => import("@/pages/DailyOperations"));
const BuildingManagement = lazy(() => import("@/pages/BuildingManagement"));
const StudentPortal = lazy(() => import("@/pages/StudentPortal"));
const SuperAdminDashboard = lazy(() => import("@/pages/SuperAdminDashboard"));
const SchoolLogin = lazy(() => import("@/pages/SchoolLogin"));
const SchoolOfflinePage = lazy(() => import("@/pages/SchoolOfflinePage"));
const RegisterSchool = lazy(() => import("@/pages/RegisterSchoolPremium"));
const SchoolPlanSelection = lazy(() => import("@/pages/SchoolPlanSelection"));
const AdminLogin = lazy(() => import("@/pages/AdminLogin"));
const Onboarding = lazy(() => import("@/pages/Onboarding"));
const SchoolPublicLanding = lazy(() => import("@/pages/SchoolPublicLanding"));
const ForgotPasswordPage = lazy(() => import("@/pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("@/pages/ResetPasswordPage"));

const PageLoader = () => <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">Loading...</div>;
const NotFound = () => <div className="min-h-screen bg-background flex items-center justify-center text-center px-6"><div><div className="text-8xl font-black bg-gradient-to-r from-cyan-400 to-teal-400 bg-clip-text text-transparent mb-4">404</div><h2 className="text-2xl font-bold text-foreground mb-3">Page Not Found</h2><p className="text-muted-foreground mb-8">The page you're looking for doesn't exist or has been moved.</p><a href="/" className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-600 text-white font-semibold">Go Home</a></div></div>;
const Unauthorized = () => <div className="min-h-screen bg-background flex items-center justify-center text-center px-6"><div><div className="text-8xl font-black bg-gradient-to-r from-red-400 to-orange-400 bg-clip-text text-transparent mb-4">403</div><h2 className="text-2xl font-bold text-foreground mb-3">Access Denied</h2><p className="text-muted-foreground mb-8">You don't have permission to view this page.</p></div></div>;
const TenantRedirect = ({ to }: { to: string }) => { const { user } = useAuth(); if (user?.role === "SUPER_ADMIN") return <Navigate to="/super-admin" replace />; if (user?.role === "PARENT") return <Navigate to={`/${user?.schoolSlug || "school"}/parent-portal`} replace />; if (user?.role === "STUDENT") return <Navigate to={`/${user?.schoolSlug || "school"}/student-portal`} replace />; return <Navigate to={`/${user?.schoolSlug || "school"}/${to}`} replace />; };
const AttendanceRedirect = () => { const { user } = useAuth(); if (user?.role === "SUPER_ADMIN") return <Navigate to="/super-admin" replace />; const slug = user?.schoolSlug || "school"; if (user?.role === "PARENT") return <Navigate to={`/${slug}/parent-portal`} replace />; if (user?.role === "TEACHER") return <Navigate to={`/${slug}/teacher/attendance`} replace />; if (user?.role === "STUDENT") return <Navigate to={`/${slug}/student-portal`} replace />; return <Navigate to={`/${slug}/attendance`} replace />; };
const TenantHome = () => { const { user } = useAuth(); const slug = user?.schoolSlug || "school"; if (user?.role === "STUDENT") return <Navigate to={`/${slug}/student-portal`} replace />; if (user?.role === "PARENT") return <Navigate to={`/${slug}/parent-portal`} replace />; return <Navigate to={`/${slug}/dashboard`} replace />; };
const DashboardRoute = () => { const { user } = useAuth(); const slug = user?.schoolSlug || "school"; if (user?.role === "STUDENT") return <Navigate to={`/${slug}/student-portal`} replace />; if (user?.role === "PARENT") return <Navigate to={`/${slug}/parent-portal`} replace />; return <Dashboard />; };
const TenantRoute = ({ children, allowedRoles }: { children: ReactNode; allowedRoles: string[] }) => <ProtectedRoute allowedRoles={allowedRoles}>{children}</ProtectedRoute>;
const SCHOOL_ROLES = ["SCHOOL_ADMIN", "IT_ADMIN", "ACCOUNTANT", "HR_MANAGER", "RECEPTIONIST", "LIBRARIAN", "TEACHER", "STUDENT"];
const DASHBOARD_ROLES = ["SCHOOL_ADMIN", "IT_ADMIN", "ACCOUNTANT", "HR_MANAGER", "RECEPTIONIST", "LIBRARIAN", "TEACHER"];
const ADMIN_TEACHER = ["SCHOOL_ADMIN", "TEACHER"];
const ADMIN_ONLY = ["SCHOOL_ADMIN"];
const STUDENT_ONLY = ["STUDENT"];
const PARENT_ONLY = ["PARENT"];

const STAFF_PAGE_ROLES = ["SCHOOL_ADMIN", "IT_ADMIN", "HR_MANAGER", "ACCOUNTANT"];
const STUDENTS_PAGE_ROLES = ["SCHOOL_ADMIN", "TEACHER", "IT_ADMIN", "RECEPTIONIST"];
const TEACHERS_PAGE_ROLES = ["SCHOOL_ADMIN", "IT_ADMIN", "HR_MANAGER"];
const PARENTS_PAGE_ROLES = ["SCHOOL_ADMIN", "RECEPTIONIST"];
const FINANCE_PAGE_ROLES = ["SCHOOL_ADMIN", "ACCOUNTANT"];
const OPERATIONS_ROLES = ["SCHOOL_ADMIN", "TEACHER", "IT_ADMIN", "HR_MANAGER", "RECEPTIONIST", "LIBRARIAN"];
const ATTENDANCE_ROLES = ["SCHOOL_ADMIN", "TEACHER", "HR_MANAGER"];
const REPORTS_ROLES = ["SCHOOL_ADMIN", "TEACHER", "ACCOUNTANT", "HR_MANAGER"];
const TRANSPORT_ROLES = ["SCHOOL_ADMIN", "TEACHER", "RECEPTIONIST"];

const getSchoolSubdomainSlug = () => {
  if (typeof window === "undefined") return null;
  const hostname = window.location.hostname.toLowerCase();
  const rootDomain = "schoolos.click";
  if (!hostname.endsWith(`.${rootDomain}`)) return null;
  const slug = hostname.slice(0, -(rootDomain.length + 1));
  const reserved = new Set(["www", "api", "admin", "app", "mail", "support", "help", "portal", "login", "super-admin"]);
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug) && !reserved.has(slug) ? slug : null;
};

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <SyncProvider>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={getSchoolSubdomainSlug() ? <SchoolPublicLanding /> : <LandingPage />} />
                <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                <Route path="/terms-of-service" element={<TermsOfServicePage />} />
                <Route path="/portal" element={<PortalSelector />} />
                <Route path="/school-login" element={<SchoolLogin />} />
                <Route path="/school-login/:schoolSlug" element={<LoginPage />} />
                <Route path="/school/:schoolSlug" element={<SchoolPublicLanding />} />
                <Route path="/:schoolSlug/offline" element={<SchoolOfflinePage />} />
                <Route path="/school-offline/:schoolSlug" element={<SchoolOfflinePage />} />
                <Route path="/register-school" element={<RegisterSchool />} />
                <Route path="/register-school/plans" element={<SchoolPlanSelection />} />
                <Route path="/register-school/form" element={<RegisterSchool />} />
                <Route path="/admin-login" element={<AdminLogin />} />
                <Route path="/admin" element={<AdminLogin />} />
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/onboarding" element={<ProtectedRoute allowedRoles={["SCHOOL_ADMIN"]}><Onboarding /></ProtectedRoute>} />
                <Route path="/super-admin" element={<ProtectedRoute allowedRoles={["SUPER_ADMIN"]}><SuperAdminDashboard /></ProtectedRoute>} />
                <Route path="/:schoolSlug/parent-portal" element={<ProtectedRoute allowedRoles={PARENT_ONLY}><ParentPortal /></ProtectedRoute>} />
                <Route path="/:schoolSlug/login" element={<LoginPage />} />
                <Route path="/login" element={<Navigate to="/school-login" replace />} />
                <Route path="/dashboard" element={<TenantRedirect to="dashboard" />} />
                <Route path="/daily-operations" element={<TenantRedirect to="daily-operations" />} />
                <Route path="/students" element={<TenantRedirect to="students" />} />
                <Route path="/parents" element={<TenantRedirect to="parents" />} />
                <Route path="/teachers" element={<TenantRedirect to="teachers" />} />
                <Route path="/staff" element={<TenantRedirect to="staff" />} />
                <Route path="/homework" element={<TenantRedirect to="homework" />} />
                <Route path="/exams" element={<TenantRedirect to="exams" />} />
                <Route path="/timetable" element={<TenantRedirect to="timetable" />} />
                <Route path="/notices" element={<TenantRedirect to="notices" />} />
                <Route path="/transport" element={<TenantRedirect to="transport" />} />
                <Route path="/reports" element={<TenantRedirect to="reports" />} />
                <Route path="/subscription" element={<TenantRedirect to="subscription" />} />
                <Route path="/attendance" element={<AttendanceRedirect />} />
                <Route path="/leave-management" element={<TenantRedirect to="leave-management" />} />
                <Route path="/payroll" element={<TenantRedirect to="payroll" />} />
                <Route path="/communication" element={<TenantRedirect to="communication" />} />
                <Route path="/question-bank" element={<TenantRedirect to="question-bank" />} />
                <Route path="/whatsapp-settings" element={<TenantRedirect to="whatsapp-settings" />} />
                <Route path="/notifications" element={<TenantRedirect to="notifications" />} />
                <Route path="/finance" element={<TenantRedirect to="finance" />} />
                <Route path="/settings" element={<TenantRedirect to="settings" />} />
                <Route path="/buildings" element={<TenantRedirect to="buildings" />} />
                <Route path="/student-portal" element={<TenantRedirect to="student-portal" />} />
                <Route path="/parent-portal" element={<TenantRedirect to="parent-portal" />} />
                <Route path="/:schoolSlug" element={<ProtectedRoute allowedRoles={SCHOOL_ROLES}><DashboardLayout /></ProtectedRoute>}>
                  <Route index element={<TenantHome />} />
                  <Route path="dashboard" element={<TenantRoute allowedRoles={DASHBOARD_ROLES}><DashboardRoute /></TenantRoute>} />
                  <Route path="daily-operations" element={<TenantRoute allowedRoles={OPERATIONS_ROLES}><DailyOperations /></TenantRoute>} />
                  <Route path="settings" element={<TenantRoute allowedRoles={ADMIN_ONLY}><Settings /></TenantRoute>} />
                  <Route path="google-classroom" element={<TenantRoute allowedRoles={ADMIN_TEACHER}><GoogleClassroom /></TenantRoute>} />
                  <Route path="buildings" element={<TenantRoute allowedRoles={ADMIN_ONLY}><BuildingManagement /></TenantRoute>} />
                  <Route path="classes" element={<TenantRoute allowedRoles={ADMIN_TEACHER}><Classes /></TenantRoute>} />
                  <Route path="teachers" element={<TenantRoute allowedRoles={TEACHERS_PAGE_ROLES}><Teachers /></TenantRoute>} />
                  <Route path="students" element={<TenantRoute allowedRoles={STUDENTS_PAGE_ROLES}><Students /></TenantRoute>} />
                  <Route path="parents" element={<TenantRoute allowedRoles={PARENTS_PAGE_ROLES}><Parents /></TenantRoute>} />
                  <Route path="finance" element={<TenantRoute allowedRoles={FINANCE_PAGE_ROLES}><Finance /></TenantRoute>} />
                  <Route path="staff" element={<TenantRoute allowedRoles={STAFF_PAGE_ROLES}><Staff /></TenantRoute>} />
                  <Route path="leave-management" element={<TenantRoute allowedRoles={["SCHOOL_ADMIN", "HR_MANAGER", "TEACHER", "ACCOUNTANT", "IT_ADMIN", "RECEPTIONIST", "LIBRARIAN"]}><LeaveManagement /></TenantRoute>} />
                  <Route path="payroll" element={<TenantRoute allowedRoles={["SCHOOL_ADMIN", "HR_MANAGER", "ACCOUNTANT"]}><PayrollManagement /></TenantRoute>} />
                  <Route path="communication" element={<TenantRoute allowedRoles={["SCHOOL_ADMIN", "TEACHER"]}><CommunicationInbox /></TenantRoute>} />
                  <Route path="question-bank" element={<TenantRoute allowedRoles={ADMIN_TEACHER}><QuestionBank /></TenantRoute>} />
                  <Route path="whatsapp-settings" element={<TenantRoute allowedRoles={ADMIN_ONLY}><WhatsAppSettings /></TenantRoute>} />
                  <Route path="homework" element={<TenantRoute allowedRoles={ADMIN_TEACHER}><Homework /></TenantRoute>} />
                  <Route path="exams" element={<TenantRoute allowedRoles={ADMIN_TEACHER}><Exams /></TenantRoute>} />
                  <Route path="timetable" element={<TenantRoute allowedRoles={ADMIN_TEACHER}><Timetable /></TenantRoute>} />
                  <Route path="notices" element={<TenantRoute allowedRoles={SCHOOL_ROLES}><NoticeBoard /></TenantRoute>} />
                  <Route path="transport" element={<TenantRoute allowedRoles={TRANSPORT_ROLES}><Transport /></TenantRoute>} />
                  <Route path="reports" element={<TenantRoute allowedRoles={REPORTS_ROLES}><Reports /></TenantRoute>} />
                  <Route path="subscription" element={<TenantRoute allowedRoles={ADMIN_ONLY}><Subscription /></TenantRoute>} />
                  <Route path="attendance" element={<TenantRoute allowedRoles={ATTENDANCE_ROLES}><AttendanceLive /></TenantRoute>} />
                  <Route path="attendance/mark" element={<TenantRoute allowedRoles={ATTENDANCE_ROLES}><AttendanceLive /></TenantRoute>} />
                  <Route path="notifications" element={<TenantRoute allowedRoles={SCHOOL_ROLES}><Notifications /></TenantRoute>} />
                  <Route path="student-portal" element={<TenantRoute allowedRoles={STUDENT_ONLY}><StudentPortal /></TenantRoute>} />
                  <Route path="student-portal/:section" element={<TenantRoute allowedRoles={STUDENT_ONLY}><StudentPortal /></TenantRoute>} />
                  <Route path="teacher/classes" element={<TenantRoute allowedRoles={["TEACHER"]}><Classes /></TenantRoute>} />
                  <Route path="teacher/attendance" element={<TenantRoute allowedRoles={["TEACHER"]}><AttendanceLive /></TenantRoute>} />
                  <Route path="teacher/grades" element={<TenantRoute allowedRoles={["TEACHER"]}><Exams /></TenantRoute>} />
                </Route>
                <Route path="/unauthorized" element={<Unauthorized />} />
                <Route path="/404" element={<NotFound />} />
                <Route path="*" element={<Navigate to="/404" replace />} />
              </Routes>
            </Suspense>
            <OfflineSyncBanner />
            <Toaster position="top-right" richColors />
          </SyncProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
