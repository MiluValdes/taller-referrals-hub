import { afterEach, describe, expect, it, vi } from "vitest";
import { shouldUseMockData } from "@/lib/data-mode";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("shouldUseMockData", () => {
  it("always uses mock data in demo mode", () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("NODE_ENV", "production");
    expect(shouldUseMockData(true)).toBe(true);
    expect(shouldUseMockData(false)).toBe(true);
  });

  it("uses mock data outside production only when credentials are missing", () => {
    vi.stubEnv("DEMO_MODE", "");
    vi.stubEnv("NODE_ENV", "development");
    expect(shouldUseMockData(false)).toBe(true);
    expect(shouldUseMockData(true)).toBe(false);
  });

  it("never uses mock data in production without demo mode", () => {
    vi.stubEnv("DEMO_MODE", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(shouldUseMockData(false)).toBe(false);
    expect(shouldUseMockData(true)).toBe(false);
  });
});
