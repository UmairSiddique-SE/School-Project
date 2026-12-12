import { afterEach, describe, expect, it, vi } from "vitest";
import { buildTenantPath, clearAccessToken, getAccessToken, getCurrentTenantSlug, normalizePublicPlans, setAccessToken } from "./apiClient";

afterEach(() => {
  clearAccessToken();
});

describe("in-memory access token", () => {
  it("stores and clears the bearer token without browser persistence", () => {
    setAccessToken("access-token");

    expect(getAccessToken()).toBe("access-token");
    clearAccessToken();
    expect(getAccessToken()).toBeNull();
  });
});

describe("public subscription plan normalization", () => {
  it("keeps the three public SchoolOS plans in catalogue order", () => {
    const plans = normalizePublicPlans([
      { planKey: "FREE_TRIAL", price: 0, period: "1 day", maxStudents: 20 },
      { planKey: "PROFESSIONAL", price: 3000, period: "per month", maxStudents: 500 },
      { planKey: "PREMIUM", price: 5000, period: "per month", maxStudents: 999999 },
    ]) as Array<{ planKey: string; price: number; maxStudents: number }>;

    expect(plans).toEqual([
      expect.objectContaining({ planKey: "FREE_TRIAL", price: 0, maxStudents: 20 }),
      expect.objectContaining({ planKey: "PROFESSIONAL", price: 3000, maxStudents: 500 }),
      expect.objectContaining({ planKey: "PREMIUM", price: 5000, maxStudents: 999999 }),
    ]);
  });

  it("uses safe defaults for missing prices and excludes unknown legacy keys", () => {
    const plans = normalizePublicPlans([
      { planKey: "FREE_TRIAL", price: null },
      { planKey: "PROFESSIONAL", price: null },
      { planKey: "PREMIUM", price: null },
      { planKey: "LEGACY_ENTERPRISE", price: 9999 },
    ]) as Array<{ planKey: string; price: number; period: string }>;

    expect(plans).toEqual([
      expect.objectContaining({ planKey: "FREE_TRIAL", price: 0, period: "1 day" }),
      expect.objectContaining({ planKey: "PROFESSIONAL", price: 3000, period: "per month" }),
      expect.objectContaining({ planKey: "PREMIUM", price: 5000, period: "per month" }),
    ]);
  });
});

describe("tenant slug detection", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const setPath = (pathname: string, hostname = "schoolos.click") => {
    vi.stubGlobal("window", {
      location: { hostname, pathname },
      sessionStorage: { getItem: () => null },
    });
  };

  it.each([
    "/dashboard",
    "/students",
    "/teachers",
    "/parents",
    "/finance",
    "/attendance",
    "/notices",
    "/settings",
    "/reports",
  ])("does not mistake root compatibility route %s for a tenant", (pathname) => {
    setPath(pathname);
    expect(getCurrentTenantSlug()).toBeNull();
  });

  it("resolves a real school slug from its nested portal path", () => {
    setPath("/umair-high-school/dashboard");
    expect(getCurrentTenantSlug()).toBe("umair-high-school");
  });

  it("resolves a school slug from the public school path", () => {
    setPath("/school/umair-high-school");
    expect(getCurrentTenantSlug()).toBe("umair-high-school");
  });

  it("resolves a school slug from the school login path", () => {
    setPath("/school-login/umair-high-school");
    expect(getCurrentTenantSlug()).toBe("umair-high-school");
  });

  it("ignores a cross-tenant /:slug/dashboard path when already on a tenant subdomain", () => {
    setPath("/sarfraz-grammmer-school-2/dashboard", "umair-model-school.schoolos.click");
    expect(getCurrentTenantSlug()).toBe("umair-model-school");
  });

  it("uses the tenant subdomain when no tenant path is present", () => {
    setPath("/dashboard", "umair-high-school.schoolos.click");
    expect(getCurrentTenantSlug()).toBe("umair-high-school");
  });

  it("ignores a cross-tenant /school/:slug path when already on a tenant subdomain", () => {
    setPath("/school/sarfraz-grammmer-school-2", "umair-model-school.schoolos.click");
    expect(getCurrentTenantSlug()).toBe("umair-model-school");
  });

  it("resolves clean subdomain paths for multiple tenants without duplicating slugs", () => {
    setPath("/google-classroom", "alpha-academy.schoolos.click");
    expect(getCurrentTenantSlug()).toBe("alpha-academy");
    expect(buildTenantPath("/google-classroom", "alpha-academy")).toBe("/google-classroom");
    expect(buildTenantPath("/dashboard", "alpha-academy")).toBe("/dashboard");

    setPath("/students", "beta-college.schoolos.click");
    expect(getCurrentTenantSlug()).toBe("beta-college");
    expect(buildTenantPath("/google-classroom", "beta-college")).toBe("/google-classroom");
    expect(buildTenantPath("/settings", "beta-college")).toBe("/settings");
  });

  it("preserves slug prefix on the root domain when no tenant subdomain is active", () => {
    setPath("/alpha-academy/dashboard", "schoolos.click");
    expect(buildTenantPath("/google-classroom", "alpha-academy")).toBe("/alpha-academy/google-classroom");
    expect(buildTenantPath("/dashboard", "beta-college")).toBe("/beta-college/dashboard");
  });
});
