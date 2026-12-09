import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { getHostTenantSlug } from "@/api/apiClient";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return null;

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

  const pathSlug = location.pathname.split("/").filter(Boolean)[0];
  const isPlatformPath = pathSlug === "super-admin" || pathSlug === "onboarding";
  const hostSlug = getHostTenantSlug();

  if (hostSlug) {
    if (user?.role === "SUPER_ADMIN") {
      return <Navigate to="/unauthorized" replace />;
    }
    if (user?.schoolSlug && user.schoolSlug.toLowerCase() !== hostSlug) {
      return <Navigate to="/unauthorized" replace />;
    }
    if (pathSlug && !isPlatformPath && pathSlug.toLowerCase() !== hostSlug) {
      return <Navigate to="/404" replace />;
    }
  } else if (user?.schoolSlug && pathSlug && !isPlatformPath && pathSlug !== user.schoolSlug) {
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
