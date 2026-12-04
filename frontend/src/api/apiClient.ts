import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000/api",
  headers: { "Content-Type": "application/json" },
});

const getStoredToken = () => typeof window === "undefined" ? null : window.localStorage.getItem("auth_token");
const getStoredRefreshToken = () => typeof window === "undefined" ? null : window.localStorage.getItem("auth_refresh_token");

const getCurrentTenantSlug = (): string | null => {
  if (typeof window === "undefined") return null;

  const hostname = window.location.hostname.toLowerCase();
  const rootDomain = "schoolos.click";
  if (hostname.endsWith("." + rootDomain)) {
    const hostSlug = hostname.slice(0, -(rootDomain.length + 1));
    const reserved = new Set(["www", "api", "admin", "app", "mail", "support", "help", "portal", "login", "super-admin"]);
    if (/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(hostSlug) && !reserved.has(hostSlug)) return hostSlug;
  }

  const segments = window.location.pathname.split("/").filter(Boolean);
  const reservedPaths = new Set(["portal", "login", "register-school", "admin-login", "admin", "onboarding", "super-admin", "404", "school-offline"]);
  const pathSlug = segments[0] === "school-login" ? segments[1] : segments[0];
  if (!pathSlug || reservedPaths.has(pathSlug)) return null;
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(pathSlug) ? pathSlug : null;
};

const normalizePublicPlans = (data: unknown) => {
  if (!Array.isArray(data)) return data;
  const fallbackPrices: Record<string, number> = {
    FREE_TRIAL: 0,
    PROFESSIONAL: 3000,
    PREMIUM: 5000,
  };
  const fallbackPeriods: Record<string, string> = {
    FREE_TRIAL: "trial",
    PROFESSIONAL: "per month",
    PREMIUM: "per month",
  };
  return data.map((plan: any) => {
    const planKey = String(plan?.planKey || "").toUpperCase();
    if (!(planKey in fallbackPrices)) return plan;
    const rawPrice = Number(plan?.price);
    return {
      ...plan,
      planKey,
      price: Number.isFinite(rawPrice) && (planKey === "FREE_TRIAL" || rawPrice > 0)
        ? rawPrice
        : fallbackPrices[planKey],
      period: String(plan?.period || "").trim() || fallbackPeriods[planKey],
    };
  });
};

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  const tenantSlug = getCurrentTenantSlug();
  if (tenantSlug) {
    config.headers = config.headers ?? {};
    config.headers["X-SchoolOS-Tenant"] = tenantSlug;
  }

  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (typeof window !== "undefined" && String(config.url || "").replace(/^\//, "").startsWith("auth/register-school")) {
    const selectedPlan = window.sessionStorage.getItem("edusphere_registration_plan");
    if (selectedPlan && config.data && typeof config.data === "object") {
      config.data = { ...config.data, requestedPlan: selectedPlan };
    }
  }

  return config;
});

let refreshPromise: Promise<string | null> | null = null;

const refreshAccessToken = async (): Promise<string | null> => {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) return null;
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${apiClient.defaults.baseURL}/auth/refresh`, { refreshToken })
      .then((response) => {
        const nextAccessToken = response.data?.accessToken as string | undefined;
        const nextRefreshToken = response.data?.refreshToken as string | undefined;
        if (!nextAccessToken) return null;
        localStorage.setItem("auth_token", nextAccessToken);
        if (nextRefreshToken) localStorage.setItem("auth_refresh_token", nextRefreshToken);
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

    if (status === 401 && original && !original._retry && !/\/auth\/(login|refresh|logout|verify-email)/.test(requestUrl)) {
      original._retry = true;
      const nextToken = await refreshAccessToken();
      if (nextToken) {
        original.headers = original.headers ?? {};
        original.headers.Authorization = `Bearer ${nextToken}`;
        return apiClient(original);
      }
      localStorage.removeItem("auth_token");
      localStorage.removeItem("auth_refresh_token");
      localStorage.removeItem("auth_user");
      window.dispatchEvent(new Event("edusphere:session-expired"));
    }
    return Promise.reject(error);
  },
);

export default apiClient;
