import { afterEach, describe, expect, it } from "vitest";
import { clearAccessToken, getAccessToken, normalizePublicPlans, setAccessToken } from "./apiClient";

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
  it("keeps Free Trial, Professional, and Premium in the public catalogue", () => {
    const plans = normalizePublicPlans([
      { planKey: "FREE_TRIAL", price: 0, period: "1 day", maxStudents: 100 },
      { planKey: "PROFESSIONAL", price: 3000, period: "per month", maxStudents: 500 },
      { planKey: "PREMIUM", price: 5000, period: "per month", maxStudents: 999999 },
    ]) as Array<{ planKey: string; price: number }>;

    expect(plans.map((plan) => plan.planKey)).toEqual([
      "FREE_TRIAL",
      "PROFESSIONAL",
      "PREMIUM",
    ]);
    expect(plans.map((plan) => plan.price)).toEqual([0, 3000, 5000]);
  });

  it("uses plan-specific fallbacks and excludes unknown legacy plan keys", () => {
    const plans = normalizePublicPlans([
      { planKey: "FREE_TRIAL", price: null },
      { planKey: "PREMIUM", price: null },
      { planKey: "LEGACY_ENTERPRISE", price: 9999 },
    ]) as Array<{ planKey: string; price: number; period: string }>;

    expect(plans).toEqual([
      expect.objectContaining({ planKey: "FREE_TRIAL", price: 0, period: "1 day" }),
      expect.objectContaining({ planKey: "PREMIUM", price: 5000, period: "per month" }),
    ]);
  });
});
