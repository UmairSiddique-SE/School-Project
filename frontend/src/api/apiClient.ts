import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { queueOfflineOperation, type QueuedOperation } from "@/services/offlineQueue";
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
});

let accessToken: string | null = null;

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

export const clearAccessToken = () => {
  accessToken = null;
};

export const getAccessToken = () => accessToken;

export const getHostTenantSlug = (): string | null => {
  if (typeof window === "undefined") return null;

  const hostname = window.location.hostname.toLowerCase();
  const rootDomain = "schoolos.click";
  if (!hostname.endsWith("." + rootDomain)) return null;
  const hostSlug = hostname.slice(0, -(rootDomain.length + 1));
  const reserved = new Set(["www", "api", "admin", "app", "mail", "support", "help", "portal", "login", "super-admin"]);
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(hostSlug) && !reserved.has(hostSlug) ? hostSlug : null;
};

export const buildTenantPath = (path: string, schoolSlug?: string | null): string => {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (getHostTenantSlug()) return normalizedPath;
  const slug = schoolSlug?.trim().toLowerCase();
  if (!slug) return normalizedPath;
  return `/${slug}${normalizedPath}`;
};

export const getCurrentTenantSlug = (): string | null => {
  if (typeof window === "undefined") return null;

  const hostSlug = getHostTenantSlug();
  if (hostSlug) return hostSlug;

  const segments = window.location.pathname.split("/").filter(Boolean);
  // Root-level compatibility routes redirect into a school portal; they are not tenant slugs.
  // Sending e.g. "dashboard" as X-SchoolOS-Tenant causes the backend to correctly reject the request.
  const reservedPaths = new Set([
    "www", "api", "admin", "app", "mail", "support", "help", "portal", "login", "super-admin",
    "school-login", "register-school", "register", "admin-login", "onboarding", "404", "school-offline",
    "dashboard", "daily-operations", "students", "parents", "teachers", "staff", "homework", "exams",
    "timetable", "notices", "transport", "reports", "subscription", "attendance", "notifications",
    "finance", "settings", "buildings", "student-portal", "parent-portal", "google-classroom",
    "privacy-policy", "terms-of-service", "forgot-password", "reset-password", "unauthorized",
  ]);
  const pathSlug = segments[0] === "school-login" || segments[0] === "school" ? segments[1] : segments[0];
  if (!pathSlug || reservedPaths.has(pathSlug)) return null;
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(pathSlug) ? pathSlug : null;
};

export const normalizePublicPlans = (data: unknown) => {
  if (!Array.isArray(data)) return data;
  const fallbackPrices: Record<string, number> = {
    FREE_TRIAL: 0,
    PROFESSIONAL: 3000,
    PREMIUM: 5000,
  };
  const fallbackPeriods: Record<string, string> = {
    FREE_TRIAL: "1 day",
    PROFESSIONAL: "per month",
    PREMIUM: "per month",
  };
  const fallbackNames: Record<string, string> = {
    FREE_TRIAL: "Free Trial",
    PROFESSIONAL: "Professional",
    PREMIUM: "Premium",
  };
  return data
    .map((plan: any) => {
      const planKey = String(plan?.planKey || "").toUpperCase();
      if (!Object.prototype.hasOwnProperty.call(fallbackPrices, planKey)) return null;
      const rawPrice = Number(plan?.price);
      return {
        ...plan,
        planKey,
        name: fallbackNames[planKey],
        price: plan?.price !== null && plan?.price !== undefined && String(plan.price).trim() !== "" && Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : fallbackPrices[planKey],
        period: String(plan?.period || "").trim() || fallbackPeriods[planKey],
      };
    })
    .filter(Boolean);
};

apiClient.interceptors.request.use((config) => {
  const tenantSlug = getCurrentTenantSlug();
  if (tenantSlug) {
    config.headers = config.headers ?? {};
    config.headers["X-SchoolOS-Tenant"] = tenantSlug;
  }

  if (accessToken) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  const requestMethod = String(config.method || 'get').toUpperCase();
  if (requestMethod === 'POST' && /\/finance\/payments\/?$/.test(String(config.url || ''))) {
    config.headers = config.headers ?? {};
    if (!config.headers['X-Idempotency-Key']) {
      config.headers['X-Idempotency-Key'] = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `fee_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    }
  }

  if (typeof window !== "undefined" && String(config.url || "").replace(/^\//, "").startsWith("auth/register-school")) {
    const selectedPlan = window.sessionStorage.getItem("edusphere_registration_plan");
    if (selectedPlan && config.data && typeof config.data === "object") {
      config.data = { ...config.data, requestedPlan: selectedPlan };
    }
  }

  return config;
});

const QUEUEABLE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const NON_QUEUEABLE_PATHS = /\/auth\/(login|refresh|logout|verify-email|resend-otp|forgot-password|reset-password|register-school)/;

const queueCategoryFor = (url: string): QueuedOperation["category"] => {
  if (/\/attendance/i.test(url)) return "ATTENDANCE";
  if (/\/students|\/people|\/teachers/i.test(url)) return "STUDENT";
  if (/\/finance|\/fees|\/payments/i.test(url)) return "FINANCE";
  if (/\/exams|\/results/i.test(url)) return "EXAMS";
  return "OTHER";
};

let refreshPromise: Promise<string | null> | null = null;

const refreshAccessToken = async (): Promise<string | null> => {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${apiClient.defaults.baseURL}/auth/refresh`, {}, { withCredentials: true })
      .then((response) => {
        const nextAccessToken = response.data?.accessToken as string | undefined;
        if (!nextAccessToken) return null;
        setAccessToken(nextAccessToken);
        return nextAccessToken;
      })
      .catch(() => null)
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
};

apiClient.interceptors.response.use(
  (response) => {
    const method = String(response.config.method || "").toLowerCase();
    const url = String(response.config.url || "");

    if (method === "get" && /\/public\/plans\/?$/.test(url)) {
      response.data = normalizePublicPlans(response.data);
    }

    const credentials = response.data?.credentials;
    if (method === "post" && /\/people\/students\/?$/.test(url) && credentials?.loginId && credentials?.password) {
      window.dispatchEvent(new CustomEvent("edusphere:student-credentials", {
        detail: { loginId: String(credentials.loginId), password: String(credentials.password), studentName: response.data?.student?.name || "Student" },
      }));
    }
    return response;
  },
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status;
    const requestUrl = String(original?.url || "");
    const method = String(original?.method || "").toUpperCase();

    // Network failures (no HTTP response) are safe to replay later only for
    // explicit mutations. Auth and registration calls are never queued.
    if (!error.response && original && QUEUEABLE_METHODS.has(method) && !NON_QUEUEABLE_PATHS.test(requestUrl)) {
      try {
        await queueOfflineOperation({
          url: requestUrl,
          method: method as QueuedOperation["method"],
          payload: typeof original.data === "string" ? JSON.parse(original.data) : original.data,
          label: `${method} ${requestUrl}`,
          category: queueCategoryFor(requestUrl),
          idempotencyKey: (original.headers as any)?.get?.('X-Idempotency-Key') || (original.headers as any)?.['X-Idempotency-Key'],
        });
      } catch {
        // If IndexedDB is unavailable, keep the original network error.
      }
      return Promise.reject(error);
    }

    if (status === 401 && original && !original._retry && !/\/auth\/(login|refresh|logout|verify-email)/.test(requestUrl)) {
      original._retry = true;
      const nextToken = await refreshAccessToken();
      if (nextToken) {
        original.headers = original.headers ?? {};
        original.headers.Authorization = `Bearer ${nextToken}`;
        return apiClient(original);
      }
      clearAccessToken();
      localStorage.removeItem("auth_user");
      window.dispatchEvent(new Event("edusphere:session-expired"));
    }
    return Promise.reject(error);
  },
);

export default apiClient;
