import React, { createContext, useContext, useState, useEffect } from "react";
import apiClient, { clearAccessToken, setAccessToken } from "@/api/apiClient";

export type UserRole =
  | "SUPER_ADMIN"
  | "SCHOOL_ADMIN"
  | "IT_ADMIN"
  | "ACCOUNTANT"
  | "HR_MANAGER"
  | "RECEPTIONIST"
  | "TEACHER"
  | "STUDENT"
  | "LIBRARIAN"
  | "PARENT";
export type ActivationStatus = "ACTIVE" | "PAYMENT_REQUIRED" | "PAYMENT_PENDING" | "APPROVAL_PENDING" | "EXPIRED";

export interface User {
  id: string;
  name: string;
  email: string;
  loginId?: string;
  role: UserRole;
  schoolId?: string;
  schoolName?: string;
  schoolSlug?: string;
  phone?: string;
  avatarUrl?: string;
  activationStatus?: ActivationStatus;
  plan?: string;
  lastLoginAt?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  previewRole: UserRole | null;
  login: (token: string, user: User, refreshToken?: string) => void;
  logout: () => void;
  setPreviewRole: (role: UserRole | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);

  useEffect(() => {
    let active = true;
    const storedUser = localStorage.getItem("auth_user");

    const clearSession = () => {
      localStorage.removeItem("auth_user");
      clearAccessToken();
      if (active) {
        setToken(null);
        setRefreshToken(null);
        setUser(null);
        setPreviewRole(null);
      }
    };

    const hydrate = async () => {
      if (!storedUser) {
        if (active) setIsLoading(false);
        return;
      }

      try {
        const parsedUser = JSON.parse(storedUser) as User;
        if (!active) return;
        setToken(null);
        setUser(parsedUser);

        try {
          const response = await apiClient.get("/auth/me");
          const freshUser = response.data?.user ?? response.data;
          if (active && freshUser) {
            const mergedUser = { ...parsedUser, ...freshUser } as User;
            setUser(mergedUser);
            localStorage.setItem("auth_user", JSON.stringify(mergedUser));
          }
          if (active) setToken("restored");
        } catch (error: any) {
          // Do not keep rendering a stale local session when the server has
          // rejected the current account/token. This prevents a locked/expired
          // school from showing the dashboard while every protected API call
          // fails with 401/403.
          const status = error?.response?.status;
          if (status === 401 || status === 403) {
            clearSession();
          }
        }
      } catch {
        clearSession();
      } finally {
        if (active) setIsLoading(false);
      }
    };

    const handleSessionExpired = () => clearSession();
    window.addEventListener("edusphere:session-expired", handleSessionExpired);
    void hydrate();

    return () => {
      active = false;
      window.removeEventListener("edusphere:session-expired", handleSessionExpired);
    };
  }, []);

  const login = (newToken: string, newUser: User, newRefreshToken?: string) => {
    void newRefreshToken;
    setAccessToken(newToken);
    setToken(newToken);
    setRefreshToken(null);
    setUser(newUser);
    setPreviewRole(null);
    localStorage.setItem("auth_user", JSON.stringify(newUser));
  };

  const logout = () => {
    // Revoke the server-side refresh token before discarding local state.
    void apiClient.post('/auth/logout', {}).catch(() => undefined);
    clearAccessToken();
    setToken(null);
    setRefreshToken(null);
    setUser(null);
    setPreviewRole(null);
    localStorage.removeItem("auth_user");
  };

  const isAuthenticated = !!user && !!token;
  return (
    <AuthContext.Provider
      value={{ user, token, refreshToken, isAuthenticated, isLoading, previewRole, login, logout, setPreviewRole }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};
