import { afterEach, describe, expect, it, vi } from "vitest";
import { echoCacheSeconds } from "@/config/echo";
import { suggestionTexts } from "@/config/suggestion";
import type { Admission } from "@/lib/admission";
import { driveFileId, mockCvReader, type CvReader } from "@/lib/cv";
import { mockEchoClient, type EchoClient, type EchoProcess, type EchoRole } from "@/lib/echo";
import { parseReferralSheet, type Referral } from "@/lib/referrals";
import { getMatches, memoryStore, mockMatcher, validateAnswer, type Matcher, type Matches } from "@/lib/suggestion";
import { mockEcho } from "@/mock/echo";
import { mockReferralSheet } from "@/mock/referral-sheet";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const roles = mockEcho.openRoles;

const referral = (fields: Partial<Referral> = {}): Referral => ({
  row: 2,
  submittedAt: "2026-12-01T00:00:00.000Z",
  candidateName: "Lucía Fernández",
  candidateEmail: "lucia.fernandez@example.com",
  position: "Senior React Developer",
  country: "Argentina",
  linkedin: "https://www.linkedin.com/in/lucia-fernandez",
  cv: "https://drive.google.com/file/d/mock-cv-lucia/view",
  primarySkill: "React",
  referrerName: "Ana Torres",
  referrerEmail: "ana.torres@tallertechnologies.net",
  ...fields,
});

const accepted = (...rs: Referral[]) => new Map<number, Admission>(rs.map((r) => [r.row, { status: "accepted" }]));

/** Runs getMatches with mocks and waits for every row. */
async function matchAll(
  rs: Referral[],
  admissions: Map<number, Admission>,
  { matcher = mockMatcher as Matcher, store = memoryStore(), echo = mockEchoClient as EchoClient, cv = mockCvReader as CvReader } = {},
) {
  const map = getMatches(rs, admissions, { getEcho: () => echo, getMatcher: () => matcher, getCvReader: () => cv, store });
  const entries = await Promise.all([...map].map(async ([row, p]) => [row, await p] as const));
  return new Map<number, Matches>(entries);
}

const spy = (matcher: Matcher = mockMatcher) => ({ match: vi.fn(matcher.match) });

/** A matcher giving each role the listed score (others `fallback`), for every role it is asked about. */
const answering = (scores: Record<string, number>, fallback = 1) => ({
  match: vi.fn(async (_input: unknown, asked: EchoRole[]) => ({
    matches: asked.map((role) => ({ roleId: role.id, score: scores[role.id] ?? fallback, reason: `Fits ${role.title}.` })),
  })),
});

let candidates = 0;
/** A candidate unique to the test (the Echo cache is module-wide) with these Echo processes. */
function inEcho(processes: Partial<EchoProcess>[], echo: Partial<EchoClient> = {}) {
  const n = ++candidates;
  const r = referral({ row: 100 + n, candidateName: `Test Candidate ${n}`, candidateEmail: `test${n}@example.com`, linkedin: "" });
  const client: EchoClient = {
    ...mockEchoClient,
    findCandidate: async () => ({ id: `t-${n}`, name: r.candidateName, email: r.candidateEmail, linkedin: "" }),
    listProcesses: async () =>
      processes.map((p) => ({ roleId: "", role: "", stage: "Screened", positionStatus: "open", echoRating: null, source: "Taller Referral", createdAt: "2026-11-01T00:00:00Z", ...p })),
    ...echo,
  };
  return { r, echo: client };
}

const matched = (m: Matches | undefined) => {
  if (m?.status !== "matched") throw new Error(`Expected matches, got ${JSON.stringify(m)}`);
  return m;
};

describe("driveFileId", () => {
  it.each([
    ["https://drive.google.com/open?id=1AbC-d_9", "1AbC-d_9"],
    ["https://drive.google.com/file/d/1AbC-d_9/view?usp=sharing", "1AbC-d_9"],
    ["https://drive.google.com/open?id=first, https://drive.google.com/open?id=second", "first"],
  ])("reads %j", (link, id) => expect(driveFileId(link)).toBe(id));

  it("is null without a Drive link", () => expect(driveFileId("")).toBeNull());
});

describe("validateAnswer", () => {
  const asked = roles.slice(0, 2);
  const ok = { roleId: "r-1", score: 4, reason: "Strong  React\nand TypeScript." };
  const other = { roleId: "r-2", score: 2, reason: "Little Java." };

  it("accepts one integer score 1–5 per asked role and keeps each reason on one line", () => {
    expect(validateAnswer({ matches: [ok, other] }, asked)).toEqual({
      "r-1": { score: 4, reason: "Strong React and TypeScript." },
      "r-2": { score: 2, reason: "Little Java." },
    });
  });

  it.each([
    ["a missing role", { matches: [ok] }],
    ["an unknown role", { matches: [ok, { ...other, roleId: "r-99" }] }],
    ["a role twice", { matches: [ok, { ...ok, score: 3 }] }],
    ["an extra role", { matches: [ok, other, { ...other, roleId: "r-3" }] }],
    ["a score of 0", { matches: [ok, { ...other, score: 0 }] }],
    ["a score of 6", { matches: [ok, { ...other, score: 6 }] }],
    ["a fractional score", { matches: [ok, { ...other, score: 3.5 }] }],
    ["a score as text", { matches: [ok, { ...other, score: "3" }] }],
    ["no reason", { matches: [ok, { ...other, reason: " " }] }],
    ["no matches", {}],
    ["no answer", null],
  ])("discards an answer with %s", (_, answer) => expect(validateAnswer(answer, asked)).toBeNull());
});

describe("getMatches", () => {
  it("keeps Echo's rating of 2 for a pipeline even when the model answers 5, and computes the unrated ones", async () => {
    const { r, echo } = inEcho([
      { roleId: "r-2", role: "Java Backend Engineer", echoRating: 2 },
      { roleId: "r-6", role: "Java Developer", positionStatus: "filled" },
    ]);
    const m = matched((await matchAll([r], accepted(r), { echo, matcher: answering({}, 5) })).get(r.row));
    expect(m.estimated).toEqual({ "r-6": { source: "estimated", score: 5, reason: "Fits Java Developer." } });
    // r-2 keeps Echo's 2, so it is not the Best fit; the Filled r-6 is never chosen either.
    expect(m.bestFit).toEqual({ role: "Senior React Developer", match: { source: "estimated", score: 5, reason: "Fits Senior React Developer." }, applied: false });
  });

  it("asks once about every open role plus the pipeline roles without Echo's rating", async () => {
    const getRole = vi.fn(mockEchoClient.getRole);
    const { r, echo } = inEcho(
      [
        { roleId: "r-1", echoRating: 4 },
        { roleId: "r-3" },
        { roleId: "r-7", positionStatus: "closed" },
        { roleId: "r-8", positionStatus: "closed", echoRating: 3 },
      ],
      { getRole },
    );
    const matcher = answering({});
    await matchAll([r], accepted(r), { echo, matcher });
    expect(matcher.match).toHaveBeenCalledTimes(1);
    expect(matcher.match.mock.calls[0][1].map((role) => role.id)).toEqual(["r-1", "r-2", "r-3", "r-4", "r-5", "r-7"]);
    expect(getRole.mock.calls).toEqual([["r-7"]]);
  });

  it("chooses as Best fit a role the candidate is already in: 'Already in this process'", async () => {
    const { r, echo } = inEcho([{ roleId: "r-3", role: "Data Engineer" }]);
    const m = matched((await matchAll([r], accepted(r), { echo, matcher: answering({ "r-3": 5 }, 2) })).get(r.row));
    expect(m.bestFit).toMatchObject({ role: "Data Engineer", match: { source: "estimated", score: 5 }, applied: true });
    expect(m.estimated["r-3"]).toMatchObject({ score: 5 });
  });

  it("uses Echo's rating when choosing Best fit", async () => {
    const { r, echo } = inEcho([{ roleId: "r-4", role: "QA Automation Engineer", echoRating: 5 }]);
    const m = matched((await matchAll([r], accepted(r), { echo, matcher: answering({ "r-4": 1 }, 4) })).get(r.row));
    expect(m.bestFit).toEqual({ role: "QA Automation Engineer", match: { source: "echo", score: 5 }, applied: true });
  });

  it("chooses as Best fit a role the candidate has not applied to: 'Not applied yet'", async () => {
    const { r, echo } = inEcho([{ roleId: "r-1", role: "Senior React Developer" }]);
    const m = matched((await matchAll([r], accepted(r), { echo, matcher: answering({ "r-1": 2, "r-5": 4 }) })).get(r.row));
    expect(m.bestFit).toMatchObject({ role: "Senior .NET Developer", match: { score: 4 }, applied: false });
  });

  it("breaks equal scores by priority, then by a role the candidate is already in", async () => {
    const twins: EchoRole[] = [
      { id: "low", title: "Go Developer", jobDescription: "Go.", requirements: "Go.", priority: "Low", status: "open" },
      { id: "high", title: "Go Engineer", jobDescription: "Go.", requirements: "Go.", priority: "High", status: "open" },
      { id: "high-2", title: "Go Lead", jobDescription: "Go.", requirements: "Go.", priority: "High", status: "open" },
    ];
    const listOpenRoles = async () => twins;
    const first = inEcho([], { listOpenRoles });
    expect(matched((await matchAll([first.r], accepted(first.r), { echo: first.echo, matcher: answering({}, 3) })).get(first.r.row)).bestFit).toMatchObject({
      role: "Go Engineer",
      applied: false,
    });
    const second = inEcho([{ roleId: "high-2", role: "Go Lead" }], { listOpenRoles });
    expect(matched((await matchAll([second.r], accepted(second.r), { echo: second.echo, matcher: answering({}, 3) })).get(second.r.row)).bestFit).toMatchObject({
      role: "Go Lead",
      applied: true,
    });
  });

  it("shows 'No open roles' when Echo has none, still computing the unrated pipelines", async () => {
    const { r, echo } = inEcho([{ roleId: "r-7", positionStatus: "closed" }], { listOpenRoles: async () => [] });
    const m = matched((await matchAll([r], accepted(r), { echo, matcher: answering({ "r-7": 3 }) })).get(r.row));
    expect(m.bestFit).toBeNull();
    expect(m.estimated["r-7"]).toMatchObject({ score: 3 });
  });

  it("makes no LLM call for Not accepted or 'Pending check' referrals and gives them no matches", async () => {
    const rejected = referral({ row: 3 });
    const pending = referral({ row: 4 });
    const admissions = new Map<number, Admission>([
      [3, { status: "rejected", reason: "Lives outside Latin America" }],
      [4, { status: "pending" }],
    ]);
    const matcher = spy();
    const matches = await matchAll([rejected, pending], admissions, { matcher });
    expect(matches.size).toBe(0);
    expect(matcher.match).not.toHaveBeenCalled();
  });

  it("retries once after an invalid answer and shows the valid one", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const valid = answering({ "r-2": 3 });
    const matcher = { match: vi.fn().mockResolvedValueOnce({ matches: [{ roleId: "r-2", score: 3, reason: "x" }] }).mockImplementationOnce(valid.match) };
    const r = referral();
    const m = matched((await matchAll([r], accepted(r), { matcher })).get(r.row));
    expect(m.bestFit).toMatchObject({ role: "Senior React Developer", match: { source: "echo", score: 4 } });
    expect(matcher.match).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["misses a requested role", (asked: EchoRole[]) => asked.slice(1).map((role) => ({ roleId: role.id, score: 5, reason: "x" }))],
    ["names an unknown role", (asked: EchoRole[]) => [...asked.slice(1), { id: "r-99" }].map((role) => ({ roleId: role.id, score: 5, reason: "x" }))],
    ["has a score outside 1–5", (asked: EchoRole[]) => asked.map((role) => ({ roleId: role.id, score: 7, reason: "x" }))],
  ])("never shows an answer that %s: 'Not available' after one retry", async (_, answer) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const matcher = { match: vi.fn(async (_input: unknown, asked: EchoRole[]) => ({ matches: answer(asked) })) };
    const r = referral();
    expect((await matchAll([r], accepted(r), { matcher })).get(r.row)).toEqual({ status: "unavailable" });
    expect(matcher.match).toHaveBeenCalledTimes(2);
  });

  it("reuses the cached scores while inputs are unchanged, and recomputes when the primary skill changes", async () => {
    const store = memoryStore();
    const matcher = spy();
    const r = referral();
    const first = await matchAll([r], accepted(r), { matcher, store });
    const again = await matchAll([r], accepted(r), { matcher, store });
    expect(matcher.match).toHaveBeenCalledTimes(1);
    expect(again).toEqual(first);

    const changed = referral({ primarySkill: "Python" });
    await matchAll([changed], accepted(changed), { matcher, store });
    expect(matcher.match).toHaveBeenCalledTimes(2);
  });

  it("recomputes when the open roles change", async () => {
    const store = memoryStore();
    const matcher = spy();
    const r = referral();
    await matchAll([r], accepted(r), { matcher, store });
    const changedRoles: EchoRole[] = roles.map((role) => (role.id === "r-1" ? { ...role, requirements: `${role.requirements} GraphQL.` } : role));
    await matchAll([r], accepted(r), { matcher, store, echo: { ...mockEchoClient, listOpenRoles: async () => changedRoles } });
    expect(matcher.match).toHaveBeenCalledTimes(2);
  });

  it("recomputes when the candidate's unrated pipelines change", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const store = memoryStore();
    const matcher = spy();
    const processes: Partial<EchoProcess>[] = [{ roleId: "r-1" }];
    const { r, echo } = inEcho(processes);
    await matchAll([r], accepted(r), { matcher, store, echo });
    processes.push({ roleId: "r-7", positionStatus: "closed" });
    vi.setSystemTime(Date.now() + (echoCacheSeconds + 1) * 1000); // past the Echo cache
    const m = matched((await matchAll([r], accepted(r), { matcher, store, echo })).get(r.row));
    expect(matcher.match).toHaveBeenCalledTimes(2);
    expect(Object.keys(m.estimated).sort()).toEqual(["r-1", "r-7"]);
  });

  it("recomputes when the CV file is modified", async () => {
    const store = memoryStore();
    const matcher = spy();
    const r = referral();
    await matchAll([r], accepted(r), { matcher, store });
    const newer: CvReader = { ...mockCvReader, stat: async (id) => ({ ...(await mockCvReader.stat(id)), modifiedTime: "2026-12-15T00:00:00.000Z" }) };
    await matchAll([r], accepted(r), { matcher, store, cv: newer });
    expect(matcher.match).toHaveBeenCalledTimes(2);
  });

  it("still matches when the CV cannot be read, and the reasons say so", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const matcher = spy();
    const unreadable: CvReader = { ...mockCvReader, text: async () => Promise.reject(new Error("403")) };
    const { r, echo } = inEcho([{ roleId: "r-1" }]);
    const m = matched((await matchAll([r], accepted(r), { matcher, cv: unreadable, echo })).get(r.row));
    expect(m.estimated["r-1"].source === "estimated" && m.estimated["r-1"].reason).toMatch(new RegExp(`${suggestionTexts.cvUnreadable.replace(".", "\\.")}$`));
    expect(matcher.match.mock.calls[0][0].cvText).toBeNull();
  });

  it("shows 'Not available' for every Accepted referral when Echo's open roles cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = referral();
    const echo = { ...mockEchoClient, listOpenRoles: async () => Promise.reject(new Error("Echo down")) };
    expect((await matchAll([r], accepted(r), { echo })).get(r.row)).toEqual({ status: "unavailable" });
  });

  it("gives the accepted sample referrals stable mock matches showing every demo case", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const all = parseReferralSheet(mockReferralSheet);
    const byName = (name: string) => all.find((r) => r.candidateName === name && r.referrerName !== "Bruno Díaz")!;
    const shown = ["Lucía Fernández", "Sofía Herrera", "Diego Silva", "Valentina Rojas", "Andrés Castillo"].map(byName);
    const admissions = accepted(...shown);
    const first = await matchAll(all, admissions);
    const second = await matchAll(all, admissions);
    expect(second).toEqual(first);
    expect(first.size).toBe(shown.length);
    const of = (name: string) => matched(first.get(byName(name).row));

    // Best fit in a role the candidate is already in, with Echo's rating.
    expect(of("Lucía Fernández").bestFit).toMatchObject({ role: "Senior React Developer", match: { source: "echo", score: 4 }, applied: true });
    // Best fit in a role the candidate is already in, computed (no CV, so the reason says so).
    expect(of("Andrés Castillo").bestFit).toMatchObject({ role: "Senior React Developer", match: { source: "estimated" }, applied: true });
    // Best fit in a role the candidate has not applied to.
    expect(of("Sofía Herrera").bestFit).toMatchObject({ role: "QA Automation Engineer", applied: false });
    expect(of("Valentina Rojas").bestFit).toMatchObject({ applied: false });
    // Computed and Echo-rated matches side by side.
    expect(Object.keys(of("Diego Silva").estimated).sort()).toEqual(["r-11", "r-12"]);

    for (const m of first.values()) {
      const { bestFit, estimated } = matched(m);
      expect(Object.keys(bestFit!).sort()).toEqual(["applied", "match", "role"]);
      for (const match of [bestFit!.match, ...Object.values(estimated)]) {
        expect(Object.keys(match).sort()).toEqual(match.source === "echo" ? ["score", "source"] : ["reason", "score", "source"]);
      }
    }
  });
});
