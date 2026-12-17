import { afterEach, describe, expect, it, vi } from "vitest";
import { suggestionTexts } from "@/config/suggestion";
import type { Admission } from "@/lib/admission";
import { driveFileId, mockCvReader, type CvReader } from "@/lib/cv";
import { mockEchoClient, type EchoClient, type EchoRole } from "@/lib/echo";
import { parseReferralSheet, type Referral } from "@/lib/referrals";
import { getSuggestions, memoryStore, mockMatcher, validateAnswer, type Matcher, type Suggestion } from "@/lib/suggestion";
import { mockEcho } from "@/mock/echo";
import { mockReferralSheet } from "@/mock/referral-sheet";

afterEach(() => vi.restoreAllMocks());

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

/** Runs getSuggestions with mocks and waits for every row. */
async function suggest(
  rs: Referral[],
  admissions: Map<number, Admission>,
  { matcher = mockMatcher as Matcher, store = memoryStore(), echo = mockEchoClient as EchoClient, cv = mockCvReader as CvReader } = {},
) {
  const map = getSuggestions(rs, admissions, { getEcho: () => echo, getMatcher: () => matcher, getCvReader: () => cv, store });
  const entries = await Promise.all([...map].map(async ([row, p]) => [row, await p] as const));
  return new Map<number, Suggestion>(entries);
}

const spy = (matcher: Matcher = mockMatcher) => ({ match: vi.fn(matcher.match) });

describe("driveFileId", () => {
  it.each([
    ["https://drive.google.com/open?id=1AbC-d_9", "1AbC-d_9"],
    ["https://drive.google.com/file/d/1AbC-d_9/view?usp=sharing", "1AbC-d_9"],
    ["https://drive.google.com/open?id=first, https://drive.google.com/open?id=second", "first"],
  ])("reads %j", (link, id) => expect(driveFileId(link)).toBe(id));

  it("is null without a Drive link", () => expect(driveFileId("")).toBeNull());
});

describe("validateAnswer", () => {
  it("accepts a listed role with an integer score 1–5 and keeps the reason on one line", () => {
    expect(validateAnswer({ roleId: "r-3", score: 4, reason: "Strong  Python\nand SQL." }, roles)).toEqual({
      status: "suggested",
      role: "Data Engineer",
      score: 4,
      reason: "Strong Python and SQL.",
    });
  });

  it.each([
    ["a role not in the list", { roleId: "r-99", score: 3, reason: "x" }],
    ["a score of 0", { roleId: "r-1", score: 0, reason: "x" }],
    ["a score of 6", { roleId: "r-1", score: 6, reason: "x" }],
    ["a fractional score", { roleId: "r-1", score: 3.5, reason: "x" }],
    ["a score as text", { roleId: "r-1", score: "3", reason: "x" }],
    ["no reason", { roleId: "r-1", score: 3, reason: " " }],
    ["no answer", null],
  ])("discards %s", (_, answer) => expect(validateAnswer(answer, roles)).toBeNull());
});

describe("getSuggestions", () => {
  it("suggests an open role with a score for an Accepted referral", async () => {
    const r = referral();
    const s = (await suggest([r], accepted(r))).get(r.row);
    expect(s).toMatchObject({ status: "suggested", role: "Senior React Developer", score: 5 });
  });

  it("makes no LLM call for Rejected or 'Pending check' referrals and gives them no suggestion", async () => {
    const rejected = referral({ row: 3 });
    const pending = referral({ row: 4 });
    const admissions = new Map<number, Admission>([
      [3, { status: "rejected", reason: "Lives outside Latin America" }],
      [4, { status: "pending" }],
    ]);
    const matcher = spy();
    const suggestions = await suggest([rejected, pending], admissions, { matcher });
    expect(suggestions.size).toBe(0);
    expect(matcher.match).not.toHaveBeenCalled();
  });

  it("reuses the cached suggestion while inputs are unchanged, and recomputes when the primary skill changes", async () => {
    const store = memoryStore();
    const matcher = spy();
    const r = referral();
    const first = await suggest([r], accepted(r), { matcher, store });
    const again = await suggest([r], accepted(r), { matcher, store });
    expect(matcher.match).toHaveBeenCalledTimes(1);
    expect(again).toEqual(first);

    const changed = referral({ primarySkill: "Python" });
    await suggest([changed], accepted(changed), { matcher, store });
    expect(matcher.match).toHaveBeenCalledTimes(2);
  });

  it("recomputes when the open roles change", async () => {
    const store = memoryStore();
    const matcher = spy();
    const r = referral();
    await suggest([r], accepted(r), { matcher, store });
    const changedRoles: EchoRole[] = roles.map((role) => (role.id === "r-1" ? { ...role, priority: "Low" } : role));
    await suggest([r], accepted(r), { matcher, store, echo: { ...mockEchoClient, listOpenRoles: async () => changedRoles } });
    expect(matcher.match).toHaveBeenCalledTimes(2);
  });

  it("recomputes when the CV file is modified", async () => {
    const store = memoryStore();
    const matcher = spy();
    const r = referral();
    await suggest([r], accepted(r), { matcher, store });
    const newer: CvReader = { ...mockCvReader, stat: async (id) => ({ ...(await mockCvReader.stat(id)), modifiedTime: "2026-12-15T00:00:00.000Z" }) };
    await suggest([r], accepted(r), { matcher, store, cv: newer });
    expect(matcher.match).toHaveBeenCalledTimes(2);
  });

  it("retries once after an invalid answer and shows the valid one", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const matcher = { match: vi.fn().mockResolvedValueOnce({ roleId: "r-99", score: 4, reason: "x" }).mockResolvedValueOnce({ roleId: "r-2", score: 3, reason: "Java fit." }) };
    const r = referral();
    const s = (await suggest([r], accepted(r), { matcher })).get(r.row);
    expect(s).toEqual({ status: "suggested", role: "Java Backend Engineer", score: 3, reason: "Java fit." });
    expect(matcher.match).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["a role not in the list", { roleId: "r-99", score: 4, reason: "x" }],
    ["a score outside 1–5", { roleId: "r-1", score: 7, reason: "x" }],
  ])("never shows an answer naming %s: 'Not available' after one retry", async (_, answer) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const matcher = { match: vi.fn().mockResolvedValue(answer) };
    const r = referral();
    expect((await suggest([r], accepted(r), { matcher })).get(r.row)).toEqual({ status: "unavailable" });
    expect(matcher.match).toHaveBeenCalledTimes(2);
  });

  it("still suggests when the CV cannot be read, and the reason says so", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const matcher = spy();
    const unreadable: CvReader = { ...mockCvReader, text: async () => Promise.reject(new Error("403")) };
    const r = referral();
    const s = (await suggest([r], accepted(r), { matcher, cv: unreadable })).get(r.row);
    expect(s).toMatchObject({ status: "suggested", role: "Senior React Developer" });
    expect(s?.status === "suggested" && s.reason).toMatch(new RegExp(`${suggestionTexts.cvUnreadable.replace(".", "\\.")}$`));
    expect(matcher.match.mock.calls[0][0].cvText).toBeNull();
  });

  it("prefers the higher-priority role when fits are equal", async () => {
    const twins: EchoRole[] = [
      { id: "low", title: "Go Developer", jobDescription: "Go services.", requirements: "Go.", priority: "Low", status: "open" },
      { id: "high", title: "Go Engineer", jobDescription: "Go services.", requirements: "Go.", priority: "High", status: "open" },
    ];
    const r = referral({ position: "Backend", primarySkill: "Go", cv: "" });
    const s = (await suggest([r], accepted(r), { echo: { ...mockEchoClient, listOpenRoles: async () => twins } })).get(r.row);
    expect(s).toMatchObject({ role: "Go Engineer" });
  });

  it("shows 'Not available' for every Accepted referral when Echo's open roles cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = referral();
    const echo = { ...mockEchoClient, listOpenRoles: async () => Promise.reject(new Error("Echo down")) };
    expect((await suggest([r], accepted(r), { echo })).get(r.row)).toEqual({ status: "unavailable" });
  });

  it("gives the accepted sample referrals stable mock suggestions with only role, score and reason", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const all = parseReferralSheet(mockReferralSheet);
    const admissions = accepted(...all);
    const first = await suggest(all, admissions);
    const second = await suggest(all, admissions);
    expect(second).toEqual(first);
    for (const s of first.values()) {
      expect(s.status).toBe("suggested");
      expect(Object.keys(s).sort()).toEqual(["reason", "role", "score", "status"]);
    }
    const andres = all.find((r) => r.candidateName === "Andrés Castillo")!;
    expect(first.get(andres.row)).toMatchObject({ role: "Senior React Developer" });
    expect((first.get(andres.row) as { reason: string }).reason).toContain(suggestionTexts.cvUnreadable);
  });
});
