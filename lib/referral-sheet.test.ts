import { afterEach, describe, expect, it, vi } from "vitest";
import { getReferralsPageData } from "@/lib/referral-sheet";
import { mockReferralSheet } from "@/mock/referral-sheet";

// Outside Next there is no data cache: run the function directly.
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

afterEach(() => {
  vi.unstubAllEnvs();
});

const internalColumns = ["Applicable?", "Why they are not applicable?", "Notas", "Referrals per referrer"];
const internalValues = mockReferralSheet.slice(1).flatMap((row) =>
  internalColumns
    .map((h) => row[mockReferralSheet[0].indexOf(h)])
    .filter((v) => typeof v === "string" && v.length > 2),
) as string[];

describe("getReferralsPageData", () => {
  it("serves the mock sheet with DEMO_MODE=true and no Google credentials", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY", "");
    for (const [email, count] of [
      ["ana.torres@tallertechnologies.net", 3],
      ["bruno.diaz@tallertechnologies.com", 3],
      ["carla.mendez@tallertechnologies.net", 3],
    ] as const) {
      const { referrals } = await getReferralsPageData({ email, isAdmin: false });
      expect(referrals).toHaveLength(count);
    }
  });

  it("gives a referrer no other referrer's row and no internal column value", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    const data = await getReferralsPageData(
      { email: "ana.torres@tallertechnologies.net", isAdmin: false },
      "bruno.diaz@tallertechnologies.com",
    );
    const text = JSON.stringify(data).toLowerCase();

    expect(data.referrers).toEqual([]);
    expect(data.referrals.every((r) => r.referrerEmail.trim().toLowerCase() === "ana.torres@tallertechnologies.net")).toBe(true);
    for (const other of ["bruno", "carla", "mateo gómez", "sofía herrera", "valentina", "camila", "andrés"]) {
      expect(text).not.toContain(other);
    }
    expect(internalValues.length).toBeGreaterThan(0);
    for (const value of internalValues) expect(text).not.toContain(value.toLowerCase());
  });

  it("gives an admin every referral, the referrer list, and a server-side referrer filter", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    const admin = { email: "rita.recruiter@tallertechnologies.net", isAdmin: true };

    const all = await getReferralsPageData(admin);
    expect(all.referrals).toHaveLength(9);
    expect(all.referrers).toHaveLength(3);

    const carla = await getReferralsPageData(admin, "carla.mendez@tallertechnologies.net");
    expect(carla.referrals.map((r) => r.referrerName)).toEqual(["Carla Méndez", "Carla Méndez", "Carla Méndez"]);
  });

  const ana = { email: "ana.torres@tallertechnologies.net", isAdmin: false };
  const withoutCredentials = (nodeEnv: string, demoMode: string) => {
    vi.stubEnv("NODE_ENV", nodeEnv);
    vi.stubEnv("DEMO_MODE", demoMode);
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY", "");
  };

  it("treats missing credentials in production as a configuration error naming the env vars", async () => {
    withoutCredentials("production", "");
    await expect(getReferralsPageData(ana)).rejects.toThrow(
      "missing GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY",
    );

    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "reader@example.iam.gserviceaccount.com");
    await expect(getReferralsPageData(ana)).rejects.toThrow(/missing GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY$/);
  });

  it("serves the mock sheet in production when DEMO_MODE=true", async () => {
    withoutCredentials("production", "true");
    expect((await getReferralsPageData(ana)).referrals).toHaveLength(3);
  });

  it("serves the mock sheet in development without credentials", async () => {
    withoutCredentials("development", "");
    expect((await getReferralsPageData(ana)).referrals).toHaveLength(3);
  });

  it("fails clearly when the sheet cannot be read", async () => {
    vi.stubEnv("DEMO_MODE", "");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "reader@example.iam.gserviceaccount.com");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY", "not-a-key");
    await expect(getReferralsPageData({ email: "ana.torres@tallertechnologies.net", isAdmin: false })).rejects.toThrow();
  });
});
