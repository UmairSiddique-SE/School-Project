import { afterEach, describe, expect, it } from "vitest";
import { clearAccessToken, getAccessToken, setAccessToken } from "./apiClient";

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
