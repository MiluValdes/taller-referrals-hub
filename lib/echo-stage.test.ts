import { afterEach, describe, expect, it, vi } from "vitest";
import { echoCacheSeconds } from "@/config/echo";
import { httpEchoClient, mockEchoClient, type EchoClient, type EchoProcess } from "@/lib/echo";
import { getEchoRoles, rolePipelines } from "@/lib/echo-stage";
import { parseReferralSheet, type Referral } from "@/lib/referrals";
import { mockReferralSheet } from "@/mock/referral-sheet";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// The Echo cache is module-wide, so each test uses its own candidate names.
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

const proc = (fields: Partial<EchoProcess>): EchoProcess => ({
  roleId: "r",
  role: "R",
  stage: "S",
  positionStatus: "open",
  echoRating: null,
  source: "Taller Referral",
  createdAt: "2026-01-01T00:00:00Z",
  ...fields,
});

const clientWith = (processes: () => EchoProcess[]): EchoClient => ({
  findCandidate: async (identity) => ({ id: "c", ...identity }),
  listProcesses: async () => processes(),
  listOpenRoles: async () => [],
  getRole: async () => null,
});

describe("rolePipelines", () => {
  it("orders Open, On hold, then Filled/Closed, most recent first within each group", () => {
    const result = rolePipelines([
      proc({ roleId: "a", role: "Closed old", positionStatus: "closed", createdAt: "2024-01-01T00:00:00Z" }),
      proc({ roleId: "b", role: "Open old", positionStatus: "open", createdAt: "2025-01-01T00:00:00Z" }),
      proc({ roleId: "c", role: "Filled new", positionStatus: "filled", createdAt: "2026-06-01T00:00:00Z" }),
      proc({ roleId: "d", role: "On hold", positionStatus: "on_hold", createdAt: "2026-10-01T00:00:00Z" }),
      proc({ roleId: "e", role: "Open new", positionStatus: "open", createdAt: "2026-11-01T00:00:00Z" }),
    ]);
    expect(result.status === "inEcho" && result.entries.map((e) => e.role)).toEqual([
      "Open new",
      "Open old",
      "On hold",
      "Filled new",
      "Closed old",
    ]);
  });

  it("keeps one entry per role, from its most recent process, with the exact stage and Echo's rating", () => {
    const result = rolePipelines([
      proc({ roleId: "x", role: "DevOps Engineer", stage: "Rejected", createdAt: "2025-01-01T00:00:00Z", echoRating: 2 }),
      proc({ roleId: "x", role: "DevOps Engineer", stage: "Presented to Client", createdAt: "2026-11-01T00:00:00Z", echoRating: 4 }),
    ]);
    expect(result).toEqual({
      status: "inEcho",
      entries: [{ roleId: "x", role: "DevOps Engineer", stage: "Presented to Client", positionStatus: "open", echoRating: 4 }],
    });
  });

  it("passes on only the shown fields and the role id (never rendered): no source or dates", () => {
    const result = rolePipelines([proc({})]);
    expect(result.status === "inEcho" && Object.keys(result.entries[0]).sort()).toEqual(["echoRating", "positionStatus", "role", "roleId", "stage"]);
  });

  it("marks a candidate with no processes as not in Echo", () => {
    expect(rolePipelines([])).toEqual({ status: "notInEcho" });
  });
});

describe("getEchoRoles", () => {
  it("marks candidates not in Echo as not in Echo", async () => {
    const roles = await getEchoRoles([referral(2, "Nobody In Echo")], () => mockEchoClient);
    expect(roles.get(2)).toEqual({ status: "notInEcho" });
  });

  it("shows a stage change after at most the cache time", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    let stage = "Screened Candidate to be Reviewed";
    const client = clientWith(() => [proc({ stage })]);
    const rows = [referral(2, "Changing Stage")];
    const firstStage = async () => {
      const r = (await getEchoRoles(rows, () => client)).get(2);
      return r?.status === "inEcho" ? r.entries[0].stage : null;
    };

    await firstStage();
    stage = "1st Client Interview Scheduled";
    expect(await firstStage()).toBe("Screened Candidate to be Reviewed");

    vi.advanceTimersByTime(echoCacheSeconds * 1000 + 1);
    expect(await firstStage()).toBe("1st Client Interview Scheduled");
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
    await getEchoRoles(Array.from({ length: 12 }, (_, i) => referral(i + 2, `Concurrent ${i}`)), () => client);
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

    const roles = await getEchoRoles(rows, () => client);
    expect(roles.get(2)).toEqual({ status: "unavailable" });
    expect(roles.get(3)).toEqual({ status: "unavailable" });
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain(token);
    expect(JSON.stringify(fetchMock.mock.calls)).toContain(token); // it was sent, in the header

    fetchMock.mockClear();
    await getEchoRoles(rows, () => client);
    expect(fetchMock).toHaveBeenCalled(); // failures are not cached
  });

  it("marks every row unavailable when Echo is not configured", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const roles = await getEchoRoles([referral(2, "Not Configured")], () => {
      throw new Error("Echo is not configured: missing ECHO_API_URL");
    });
    expect(roles.get(2)).toEqual({ status: "unavailable" });
  });

  it("gives the sample referrals every demo case", async () => {
    const referrals = parseReferralSheet(mockReferralSheet);
    const roles = await getEchoRoles(referrals, () => mockEchoClient);
    const values = [...roles.values()];
    const entries = values.flatMap((r) => (r.status === "inEcho" ? r.entries : []));
    const counts = values.flatMap((r) => (r.status === "inEcho" ? [r.entries.length] : []));

    expect(values.some((r) => r.status === "notInEcho")).toBe(true);
    expect(counts).toContain(1);
    expect(counts).toContain(5);
    for (const status of ["open", "on_hold", "filled", "closed"]) {
      expect(entries.some((e) => e.positionStatus === status)).toBe(true);
    }
    expect(entries.some((e) => e.echoRating === null)).toBe(true);
    expect(entries.some((e) => e.echoRating !== null)).toBe(true);
    expect(referrals.some((r) => r.position === "")).toBe(true);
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

  it("maps role id, position status and Echo's rating; unknown status is closed, out-of-range rating is null", async () => {
    const raw = (role_status: unknown, rating: unknown) => ({ role_id: 9, role_title: "R", stage_name: "S", role_status, rating, source: "x", created_at: "d" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ data: [raw("On Hold", 4), raw("filled", null), raw("archived", 7), raw("open", 2.5)] })),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const processes = await httpEchoClient("https://echo.example.com", "t").listProcesses("c");
    expect(processes.map((p) => [p.roleId, p.positionStatus, p.echoRating])).toEqual([
      ["9", "on_hold", 4],
      ["9", "filled", null],
      ["9", "closed", null],
      ["9", "open", null],
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("reads any role by id, and null when Echo has none", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.endsWith("/roles/r-7")
          ? Response.json({ id: "r-7", title: "DevOps Engineer", job_description: "JD", requirements: "Req", priority: "High", status: "closed" })
          : new Response("", { status: 404 }),
      ),
    );
    const client = httpEchoClient("https://echo.example.com", "t");
    expect(await client.getRole("r-7")).toEqual({
      id: "r-7",
      title: "DevOps Engineer",
      jobDescription: "JD",
      requirements: "Req",
      priority: "High",
      status: "closed",
    });
    expect(await client.getRole("missing")).toBeNull();
  });
});
