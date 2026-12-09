import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

const ROOT_DOMAIN = "schoolos.click";
const RESERVED_HOSTS = new Set(["www", "api", "admin", "app", "mail", "support", "help", "portal", "login", "super-admin"]);

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const [redirectingToCanonicalHost, setRedirectingToCanonicalHost] = React.useState(false);

  const hostname = typeof window === "undefined" ? "" : window.location.hostname.toLowerCase();
  const hostSuffix = `.${ROOT_DOMAIN}`;
  const currentHostSlug = hostname.endsWith(hostSuffix)
    ? hostname.slice(0, -hostSuffix.length)
    : null;
  const isSchoolSubdomain = Boolean(
    currentHostSlug &&
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(currentHostSlug) &&
    !RESERVED_HOSTS.has(currentHostSlug),
  );
  const pathSlug = location.pathname.split("/").filter(Boolean)[0];
  const isSuperAdminPath = location.pathname.startsWith("/super-admin");
  const isPlatformPath = isSuperAdminPath || location.pathname.startsWith("/onboarding");
  const pathMatchesAuthenticatedSchool = Boolean(
    user?.schoolSlug &&
    (!pathSlug || pathSlug === user.schoolSlug || pathSlug === "onboarding"),
  );
  const shouldCanonicalizeHost = Boolean(
    isAuthenticated &&
    user?.schoolSlug &&
    user.role !== "SUPER_ADMIN" &&
    !isSuperAdminPath &&
    pathMatchesAuthenticatedSchool &&
    isSchoolSubdomain &&
    currentHostSlug !== user.schoolSlug.toLowerCase(),
  );

  React.useEffect(() => {
    if (!shouldCanonicalizeHost || !user?.schoolSlug || typeof window === "undefined") return;
    setRedirectingToCanonicalHost(true);
    const target = new URL(window.location.href);
    target.protocol = "https:";
    target.hostname = `${user.schoolSlug.toLowerCase()}.${ROOT_DOMAIN}`;
    target.port = "";
    window.location.replace(target.toString());
  }, [shouldCanonicalizeHost, user?.schoolSlug]);

  if (isLoading || redirectingToCanonicalHost || shouldCanonicalizeHost) return null;

  if (!isAuthenticated) {
    return (
      <Navigate
        to={allowedRoles?.includes("SUPER_ADMIN") ? "/admin/login" : "/school-login"}
        replace
      />
    );
  }

  if (user?.role === "STUDENT" && user.mustChangePassword) {
    return (
      <Navigate
        to={user.schoolSlug ? `/${user.schoolSlug}/login?role=student` : "/school-login?role=student"}
        replace
      />
    );
  }

  if (allowedRoles && (!user || !allowedRoles.includes(user.role))) {
    if (user?.role === "SUPER_ADMIN") return <Navigate to="/super-admin" replace />;
    if (user?.schoolSlug) {
      if (user.role === "STUDENT") return <Navigate to={`/${user.schoolSlug}/student-portal`} replace />;
      if (user.role === "TEACHER") return <Navigate to={`/${user.schoolSlug}/teacher/classes`} replace />;
      if (user.role === "PARENT") return <Navigate to={`/${user.schoolSlug}/parent-portal`} replace />;
      return <Navigate to={`/${user.schoolSlug}/dashboard`} replace />;
    }
    return <Navigate to="/unauthorized" replace />;
  }

  if (user?.schoolSlug && pathSlug && !isPlatformPath && pathSlug !== user.schoolSlug) {
    return <Navigate to={location.pathname.replace(/^\/[^/]+/, `/${user.schoolSlug}`)} replace />;
  }

  const onboardingLocked =
    user?.role === "SCHOOL_ADMIN" &&
    user.activationStatus &&
    user.activationStatus !== "ACTIVE";

  if (onboardingLocked && !location.pathname.startsWith("/onboarding")) {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
};
