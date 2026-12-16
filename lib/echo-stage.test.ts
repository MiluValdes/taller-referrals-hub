import { afterEach, describe, expect, it, vi } from "vitest";
import { echoCacheSeconds } from "@/config/echo";
import { httpEchoClient, mockEchoClient, type EchoClient, type EchoProcess } from "@/lib/echo";
import { getCurrentStages } from "@/lib/echo-stage";
import { parseReferralSheet, type Referral } from "@/lib/referrals";
import { mockReferralSheet } from "@/mock/referral-sheet";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// The stage cache is module-wide, so each test uses its own candidate names.
const referral = (row: number, candidateName: string): Referral => ({
  row,
  submittedAt: "2026-12-01T00:00:00.000Z",
  candidateName,
  candidateEmail: "",
  position: "",
  country: "",
  linkedin: "",
  cv: "",
  primarySkill: "",
  referrerName: "",
  referrerEmail: "",
});

const clientWith = (processes: () => EchoProcess[]): EchoClient => ({
  findCandidate: async (identity) => ({ id: "c", ...identity }),
  listProcesses: async () => processes(),
  listOpenRoles: async () => [],
});

describe("getCurrentStages", () => {
  it("shows the most recent process's exact stage name and role", async () => {
    const client = clientWith(() => [
      { role: "Old role", stage: "Hired", source: "Taller Recruitment", createdAt: "2025-01-01T00:00:00Z" },
      { role: "DevOps Engineer", stage: "Undesirable Behavior", source: "Taller Referral", createdAt: "2026-11-01T00:00:00Z" },
      { role: "Older role", stage: "Rejected", source: "Taller Referral", createdAt: "2024-01-01T00:00:00Z" },
    ]);
    const stages = await getCurrentStages([referral(2, "Recent Process")], () => client);
    expect(stages.get(2)).toEqual({ status: "inEcho", stage: "Undesirable Behavior", role: "DevOps Engineer" });
  });

  it("marks candidates not in Echo as not in Echo", async () => {
    const stages = await getCurrentStages([referral(2, "Nobody In Echo")], () => mockEchoClient);
    expect(stages.get(2)).toEqual({ status: "notInEcho" });
  });

  it("shows a stage change after at most the cache time", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    let stage = "Screened Candidate to be Reviewed";
    const client = clientWith(() => [{ role: "R", stage, source: "", createdAt: "2026-01-01T00:00:00Z" }]);
    const rows = [referral(2, "Changing Stage")];

    await getCurrentStages(rows, () => client);
    stage = "1st Client Interview Scheduled";
    expect((await getCurrentStages(rows, () => client)).get(2)).toMatchObject({ stage: "Screened Candidate to be Reviewed" });

    vi.advanceTimersByTime(echoCacheSeconds * 1000 + 1);
    expect((await getCurrentStages(rows, () => client)).get(2)).toMatchObject({ stage: "1st Client Interview Scheduled" });
  });

  it("runs lookups concurrently, but no more than the limit at once", async () => {
    let running = 0;
    let peak = 0;
    const client = clientWith(() => []);
    client.findCandidate = async () => {
      peak = Math.max(peak, ++running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return null;
    };
    await getCurrentStages(Array.from({ length: 12 }, (_, i) => referral(i + 2, `Concurrent ${i}`)), () => client);
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThanOrEqual(5);
  });

  it("with Echo failing, marks rows unavailable, retries next time and never logs the token", async () => {
    const token = "secret-echo-token-123";
    const fetchMock = vi.fn(async () => new Response("boom", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const client = httpEchoClient("https://echo.example.com/api/", token);
    const rows = [referral(2, "Echo Down"), { ...referral(3, "Echo Down Too"), candidateEmail: "down@example.com" }];

    const stages = await getCurrentStages(rows, () => client);
    expect(stages.get(2)).toEqual({ status: "unavailable" });
    expect(stages.get(3)).toEqual({ status: "unavailable" });
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain(token);
    expect(JSON.stringify(fetchMock.mock.calls)).toContain(token); // it was sent, in the header

    fetchMock.mockClear();
    await getCurrentStages(rows, () => client);
    expect(fetchMock).toHaveBeenCalled(); // failures are not cached
  });

  it("marks every row unavailable when Echo is not configured", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const stages = await getCurrentStages([referral(2, "Not Configured")], () => {
      throw new Error("Echo is not configured: missing ECHO_API_URL");
    });
    expect(stages.get(2)).toEqual({ status: "unavailable" });
  });

  it("gives the sample referrals a mix of stages, with some pending review", async () => {
    const stages = await getCurrentStages(parseReferralSheet(mockReferralSheet), () => mockEchoClient);
    const values = [...stages.values()];
    expect(values.filter((s) => s.status === "notInEcho").length).toBeGreaterThanOrEqual(1);
    const names = new Set(values.flatMap((s) => (s.status === "inEcho" ? [s.stage] : [])));
    expect(names).toContain("Undesirable Behavior");
    expect(names.size).toBeGreaterThanOrEqual(3);
  });
});

describe("httpEchoClient", () => {
  it("asks by email, then LinkedIn, then name, and maps Echo's fields", async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        urls.push(url);
        const body = url.includes("linkedin=")
          ? [{ id: 7, full_name: "Ana P", email: null, linkedin_url: "https://www.linkedin.com/in/Ana-P/" }]
          : [];
        return Response.json(body);
      }),
    );
    const client = httpEchoClient("https://echo.example.com", "t");
    const found = await client.findCandidate({ email: "ana@example.com", linkedin: "linkedin.com/in/ana-p", name: "Ana P" });
    expect(found).toEqual({ id: "7", name: "Ana P", email: "", linkedin: "https://www.linkedin.com/in/Ana-P/" });
    expect(urls.map((u) => new URL(u).search.split("=")[0])).toEqual(["?email", "?linkedin"]);
  });
});
