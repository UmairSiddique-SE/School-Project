import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { lazy, Suspense, type ReactNode } from "react";
import { buildTenantPath, getHostTenantSlug } from "@/api/apiClient";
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
const AdminLogin = lazy(() => import("@/pages/AdminLogin"));
const Onboarding = lazy(() => import("@/pages/Onboarding"));
const SchoolPublicLanding = lazy(() => import("@/pages/SchoolPublicLanding"));
const ForgotPasswordPage = lazy(() => import("@/pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("@/pages/ResetPasswordPage"));

const PageLoader = () => <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">Loading...</div>;
const NotFound = () => <div className="min-h-screen bg-background flex items-center justify-center text-center px-6"><div><div className="text-8xl font-black bg-gradient-to-r from-cyan-400 to-teal-400 bg-clip-text text-transparent mb-4">404</div><h2 className="text-2xl font-bold text-foreground mb-3">Page Not Found</h2><p className="text-muted-foreground mb-8">The page you're looking for doesn't exist or has been moved.</p><a href="/" className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-600 text-white font-semibold">Go Home</a></div></div>;
const Unauthorized = () => <div className="min-h-screen bg-background flex items-center justify-center text-center px-6"><div><div className="text-8xl font-black bg-gradient-to-r from-red-400 to-orange-400 bg-clip-text text-transparent mb-4">403</div><h2 className="text-2xl font-bold text-foreground mb-3">Access Denied</h2><p className="text-muted-foreground mb-8">You don't have permission to view this page.</p></div></div>;
const resolveTenantRouteSlug = (userSchoolSlug?: string | null) => {
  const hostSlug = getHostTenantSlug();
  if (hostSlug) {
    if (userSchoolSlug && userSchoolSlug.toLowerCase() !== hostSlug) return null;
    return hostSlug;
  }
  return userSchoolSlug || "school";
};

const TenantRedirect = ({ to }: { to: string }) => {
  const { user } = useAuth();
  if (user?.role === "SUPER_ADMIN") {
    return getHostTenantSlug() ? <Navigate to="/unauthorized" replace /> : <Navigate to="/super-admin" replace />;
  }
  const slug = resolveTenantRouteSlug(user?.schoolSlug);
  if (!slug) return <Navigate to="/unauthorized" replace />;
  if (user?.role === "PARENT") return <Navigate to={buildTenantPath("/parent-portal", slug)} replace />;
  if (user?.role === "STUDENT") return <Navigate to={buildTenantPath("/student-portal", slug)} replace />;
  return <Navigate to={buildTenantPath(`/${to}`, slug)} replace />;
};
const AttendanceRedirect = () => {
  const { user } = useAuth();
  if (user?.role === "SUPER_ADMIN") {
    return getHostTenantSlug() ? <Navigate to="/unauthorized" replace /> : <Navigate to="/super-admin" replace />;
  }
  const slug = resolveTenantRouteSlug(user?.schoolSlug);
  if (!slug) return <Navigate to="/unauthorized" replace />;
  if (user?.role === "PARENT") return <Navigate to={buildTenantPath("/parent-portal", slug)} replace />;
  if (user?.role === "TEACHER") return <Navigate to={buildTenantPath("/teacher/attendance", slug)} replace />;
  if (user?.role === "STUDENT") return <Navigate to={buildTenantPath("/student-portal", slug)} replace />;
  return <Navigate to={buildTenantPath("/attendance", slug)} replace />;
};
const TenantHome = () => {
  const { user } = useAuth();
  const slug = resolveTenantRouteSlug(user?.schoolSlug);
  if (!slug) return <Navigate to="/unauthorized" replace />;
  if (user?.role === "STUDENT") return <Navigate to={buildTenantPath("/student-portal", slug)} replace />;
  if (user?.role === "PARENT") return <Navigate to={buildTenantPath("/parent-portal", slug)} replace />;
  return <Navigate to={buildTenantPath("/dashboard", slug)} replace />;
};
const DashboardRoute = () => {
  const { user } = useAuth();
  const slug = resolveTenantRouteSlug(user?.schoolSlug);
  if (!slug) return <Navigate to="/unauthorized" replace />;
  if (user?.role === "STUDENT") return <Navigate to={buildTenantPath("/student-portal", slug)} replace />;
  if (user?.role === "PARENT") return <Navigate to={buildTenantPath("/parent-portal", slug)} replace />;
  return <Dashboard />;
};
const SubdomainSlugGuard = ({ children, redirectTo }: { children: ReactNode; redirectTo?: string }) => {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const location = useLocation();
  const hostSlug = getHostTenantSlug();
  if (hostSlug && schoolSlug && schoolSlug.toLowerCase() !== hostSlug) {
    return <NotFound />;
  }
  if (hostSlug && redirectTo && (!schoolSlug || schoolSlug.toLowerCase() === hostSlug)) {
    return <Navigate to={{ pathname: redirectTo, search: location.search }} replace />;
  }
  return <>{children}</>;
};
const SubdomainStripSlugRedirect = () => {
  const { schoolSlug, "*": rest } = useParams<{ schoolSlug: string; "*": string }>();
  const location = useLocation();
  const hostSlug = getHostTenantSlug();
  if (!hostSlug || !schoolSlug || schoolSlug.toLowerCase() !== hostSlug) {
    return <NotFound />;
  }
  const nextPath = rest ? `/${rest.replace(/^\/+/, "")}` : "/dashboard";
  return <Navigate to={{ pathname: nextPath, search: location.search }} replace />;
};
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

const renderDashboardChildRoutes = () => (
  <>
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
  </>
);

export default function App() {
  const hostSlug = getHostTenantSlug();
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <SyncProvider>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={hostSlug ? <SchoolPublicLanding /> : <LandingPage />} />
                <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                <Route path="/terms-of-service" element={<TermsOfServicePage />} />
                <Route path="/portal" element={hostSlug ? <NotFound /> : <PortalSelector />} />
                <Route path="/school-login" element={hostSlug ? <Navigate to="/login" replace /> : <SchoolLogin />} />
                <Route path="/school-login/:schoolSlug" element={<SubdomainSlugGuard redirectTo="/login"><LoginPage /></SubdomainSlugGuard>} />
                <Route path="/school/:schoolSlug" element={<SubdomainSlugGuard redirectTo="/"><SchoolPublicLanding /></SubdomainSlugGuard>} />
                <Route path="/offline" element={hostSlug ? <SchoolOfflinePage /> : <NotFound />} />
                <Route path="/:schoolSlug/offline" element={<SubdomainSlugGuard redirectTo="/offline"><SchoolOfflinePage /></SubdomainSlugGuard>} />
                <Route path="/school-offline/:schoolSlug" element={<SubdomainSlugGuard redirectTo="/offline"><SchoolOfflinePage /></SubdomainSlugGuard>} />
                <Route path="/register-school" element={hostSlug ? <NotFound /> : <RegisterSchool />} />
                <Route path="/register-school/plans" element={hostSlug ? <NotFound /> : <Navigate to="/register-school" replace />} />
                <Route path="/register-school/form" element={hostSlug ? <NotFound /> : <Navigate to="/register-school" replace />} />
                <Route path="/admin-login" element={hostSlug ? <NotFound /> : <AdminLogin />} />
                <Route path="/admin" element={hostSlug ? <NotFound /> : <AdminLogin />} />
                <Route path="/admin/login" element={hostSlug ? <NotFound /> : <AdminLogin />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/onboarding" element={<ProtectedRoute allowedRoles={["SCHOOL_ADMIN"]}><Onboarding /></ProtectedRoute>} />
                <Route path="/super-admin" element={hostSlug ? <NotFound /> : <ProtectedRoute allowedRoles={["SUPER_ADMIN"]}><SuperAdminDashboard /></ProtectedRoute>} />
                <Route path="/:schoolSlug/parent-portal" element={<SubdomainSlugGuard><ProtectedRoute allowedRoles={PARENT_ONLY}><ParentPortal /></ProtectedRoute></SubdomainSlugGuard>} />
                <Route path="/:schoolSlug/login" element={<SubdomainSlugGuard redirectTo="/login"><LoginPage /></SubdomainSlugGuard>} />
                <Route path="/login" element={hostSlug ? <LoginPage /> : <Navigate to="/school-login" replace />} />
                {hostSlug ? (
                  <>
                    <Route path="/parent-portal" element={<ProtectedRoute allowedRoles={PARENT_ONLY}><ParentPortal /></ProtectedRoute>} />
                    <Route element={<ProtectedRoute allowedRoles={SCHOOL_ROLES}><DashboardLayout /></ProtectedRoute>}>
                      {renderDashboardChildRoutes()}
                    </Route>
                    <Route path="/:schoolSlug" element={<SubdomainStripSlugRedirect />} />
                    <Route path="/:schoolSlug/*" element={<SubdomainStripSlugRedirect />} />
                  </>
                ) : (
                  <>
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
                    <Route path="/notifications" element={<TenantRedirect to="notifications" />} />
                    <Route path="/finance" element={<TenantRedirect to="finance" />} />
                    <Route path="/settings" element={<TenantRedirect to="settings" />} />
                    <Route path="/buildings" element={<TenantRedirect to="buildings" />} />
                    <Route path="/google-classroom" element={<TenantRedirect to="google-classroom" />} />
                    <Route path="/classes" element={<TenantRedirect to="classes" />} />
                    <Route path="/student-portal" element={<TenantRedirect to="student-portal" />} />
                    <Route path="/parent-portal" element={<TenantRedirect to="parent-portal" />} />
                    <Route path="/:schoolSlug" element={<SubdomainSlugGuard><ProtectedRoute allowedRoles={SCHOOL_ROLES}><DashboardLayout /></ProtectedRoute></SubdomainSlugGuard>}>
                      <Route index element={<TenantHome />} />
                      {renderDashboardChildRoutes()}
                    </Route>
                  </>
                )}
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
