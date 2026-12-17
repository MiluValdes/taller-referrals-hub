import { afterEach, describe, expect, it, vi } from "vitest";
import { rejectionReasons } from "@/config/admission";
import { echoCacheSeconds } from "@/config/echo";
import { decideAdmission, getAdmissions } from "@/lib/admission";
import { mockEchoClient, type EchoClient, type EchoProcess } from "@/lib/echo";
import { mockPsaClient, type PsaClient } from "@/lib/psa";
import { parseReferralSheet, scopeReferrals, type Referral } from "@/lib/referrals";
import { mockReferralSheet } from "@/mock/referral-sheet";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const referral = (fields: Partial<Referral> = {}): Referral => ({
  row: 2,
  submittedAt: "2026-12-01T00:00:00.000Z",
  candidateName: "Ana Pérez",
  candidateEmail: "ana@example.com",
  position: "",
  country: "Argentina",
  linkedin: "https://www.linkedin.com/in/ana-perez",
  cv: "",
  primarySkill: "",
  referrerName: "",
  referrerEmail: "referrer@tallertechnologies.net",
  ...fields,
});

const process = (source: string, createdAt = "2025-01-01T00:00:00Z"): EchoProcess => ({
  roleId: "r",
  role: "R",
  stage: "S",
  positionStatus: "open",
  echoRating: null,
  source,
  createdAt,
});

/** Decides one referral alone in the sheet, not in Taller PSA and with no Echo processes, unless overridden. */
const decide = (r: Referral, { all = [r], isTalent = false as boolean | null, echo = [] as EchoProcess[] | null } = {}) =>
  decideAdmission(r, all, isTalent, echo);

const rejected = (reason: string) => ({ status: "rejected", reason });

describe("decideAdmission", () => {
  it("accepts when no rule applies", () => {
    expect(decide(referral())).toEqual({ status: "accepted" });
  });

  describe("rule 1: already worked at Taller", () => {
    it("rejects a current or former talent", () => {
      expect(decide(referral(), { isTalent: true })).toEqual(rejected(rejectionReasons.workedAtTaller));
    });

    it("does not reject someone not in Taller PSA", () => {
      expect(decide(referral(), { isTalent: false })).toEqual({ status: "accepted" });
    });

    it("comes first, even when every other rule would also apply", () => {
      const earlier = referral({ row: 3, submittedAt: "2026-01-01T00:00:00.000Z", referrerEmail: "other@tallertechnologies.net" });
      const r = referral({ country: "Spain" });
      expect(decide(r, { all: [earlier, r], isTalent: true, echo: [process("Taller Recruitment")] })).toEqual(
        rejected(rejectionReasons.workedAtTaller),
      );
    });
  });

  describe("rule 2: lives outside Latin America", () => {
    it("rejects a candidate living in Spain", () => {
      expect(decide(referral({ country: "Spain" }))).toEqual(rejected(rejectionReasons.outsideLatinAmerica));
    });

    it.each(["Brazil", "Brasil", "méxico ", "MEXICO", "Perú", "República Dominicana", "Panamá", "Haití", "Trinidad and Tobago", "Saint Lucia"])(
      "does not reject a candidate living in %j",
      (country) => {
        expect(decide(referral({ country }))).toEqual({ status: "accepted" });
      },
    );

    it("does not reject a blank country", () => {
      expect(decide(referral({ country: " " }))).toEqual({ status: "accepted" });
    });

    it("comes before rules 3 and 4", () => {
      const earlier = referral({ row: 3, submittedAt: "2026-01-01T00:00:00.000Z", referrerEmail: "other@tallertechnologies.net" });
      const r = referral({ country: "Spain" });
      expect(decide(r, { all: [earlier, r], echo: [process("Taller Recruitment")] })).toEqual(
        rejected(rejectionReasons.outsideLatinAmerica),
      );
    });
  });

  describe("rule 3: already referred by another Taller talent", () => {
    const first = referral({ row: 2, submittedAt: "2026-10-01T00:00:00.000Z", referrerEmail: "first@tallertechnologies.net" });
    const unrelated = { candidateEmail: "", linkedin: "", candidateName: "Someone Else" };

    it("accepts the earliest submission and rejects the later one from another referrer", () => {
      const later = referral({ row: 3, submittedAt: "2026-11-01T00:00:00.000Z", referrerEmail: "second@tallertechnologies.net" });
      const all = [later, first];
      expect(decide(first, { all })).toEqual({ status: "accepted" });
      expect(decide(later, { all })).toEqual(rejected(rejectionReasons.referredByAnother));
    });

    it.each([
      ["email", { ...unrelated, candidateEmail: " ANA@example.com" }],
      ["LinkedIn", { ...unrelated, linkedin: "linkedin.com/in/Ana-Perez/" }],
      ["normalized name", { ...unrelated, candidateName: "ana  perez" }],
    ])("matches the same candidate by %s", (_, identity) => {
      const later = referral({ row: 3, submittedAt: "2026-11-01T00:00:00.000Z", referrerEmail: "second@tallertechnologies.net", ...identity });
      expect(decide(later, { all: [first, later] })).toEqual(rejected(rejectionReasons.referredByAnother));
    });

    it("matches 'José Pérez' and 'jose perez'", () => {
      const a = referral({ ...unrelated, candidateName: "José Pérez", submittedAt: "2026-10-01T00:00:00.000Z" });
      const b = referral({ ...unrelated, row: 3, candidateName: "jose perez", referrerEmail: "second@tallertechnologies.net" });
      expect(decide(b, { all: [a, b] })).toEqual(rejected(rejectionReasons.referredByAnother));
    });

    it("does not reject a different candidate", () => {
      const other = referral({ ...unrelated, row: 3, referrerEmail: "second@tallertechnologies.net" });
      expect(decide(other, { all: [first, other] })).toEqual({ status: "accepted" });
    });

    it("does not reject two submissions from the same referrer", () => {
      const again = referral({ row: 3, submittedAt: "2026-11-01T00:00:00.000Z", referrerEmail: " First@TallerTechnologies.net" });
      expect(decide(again, { all: [first, again] })).toEqual({ status: "accepted" });
    });

    it("comes before rule 4", () => {
      const later = referral({ row: 3, referrerEmail: "second@tallertechnologies.net" });
      expect(decide(later, { all: [first, later], echo: [process("Taller Recruitment")] })).toEqual(
        rejected(rejectionReasons.referredByAnother),
      );
    });
  });

  describe("rule 4: already in Taller's candidate database", () => {
    it("rejects a candidate with an earlier 'Taller Recruitment' process", () => {
      expect(decide(referral(), { echo: [process("Taller Recruitment")] })).toEqual(rejected(rejectionReasons.inCandidateDatabase));
    });

    it("matches the source case- and space-insensitively", () => {
      expect(decide(referral(), { echo: [process(" taller recruitment ")] })).toEqual(rejected(rejectionReasons.inCandidateDatabase));
    });

    it("accepts a candidate whose only earlier process is a 'Taller Referral'", () => {
      expect(decide(referral(), { echo: [process("Taller Referral")] })).toEqual({ status: "accepted" });
    });

    it("ignores processes created after the referral", () => {
      expect(decide(referral(), { echo: [process("Taller Recruitment", "2026-12-05T00:00:00Z")] })).toEqual({ status: "accepted" });
    });

    it("ignores sources that are not Taller sources", () => {
      expect(decide(referral(), { echo: [process("LinkedIn Jobs")] })).toEqual({ status: "accepted" });
    });
  });

  describe("when a system cannot be reached", () => {
    it("is pending when Taller PSA is unavailable", () => {
      expect(decide(referral({ country: "Spain" }), { isTalent: null })).toEqual({ status: "pending" });
    });

    it("is pending when Echo is unavailable and no earlier rule rejects", () => {
      expect(decide(referral(), { echo: null })).toEqual({ status: "pending" });
    });

    it("still rejects by rule 2 when only Echo is unavailable", () => {
      expect(decide(referral({ country: "Spain" }), { echo: null })).toEqual(rejected(rejectionReasons.outsideLatinAmerica));
    });
  });
});

describe("getAdmissions", () => {
  const all = parseReferralSheet(mockReferralSheet);
  const byName = (admissions: Map<number, unknown>, rows: Referral[]) =>
    Object.fromEntries(rows.map((r) => [`${r.candidateName} (${r.referrerName})`, admissions.get(r.row)]));

  it("gives the sample referrals one rejection per rule, and accepts the rest", async () => {
    const admissions = await getAdmissions(all, all, () => mockPsaClient, () => mockEchoClient);
    expect(byName(admissions, all)).toEqual({
      "Andrés Castillo (Carla Méndez)": { status: "accepted" },
      "Camila Torres (Bruno Díaz)": rejected(rejectionReasons.workedAtTaller),
      "Valentina Rojas (Carla Méndez)": { status: "accepted" }, // only an earlier 'Taller Referral' process
      "Diego Silva (Bruno Díaz)": rejected(rejectionReasons.referredByAnother),
      "Diego Silva (Ana Torres)": { status: "accepted" },
      "Sofía Herrera (Carla Méndez)": { status: "accepted" },
      "Javier Ruiz (Ana Torres)": rejected(rejectionReasons.outsideLatinAmerica),
      "Mateo Gómez (Bruno Díaz)": rejected(rejectionReasons.inCandidateDatabase),
      "Lucía Fernández (Ana Torres)": { status: "accepted" },
    });
  });

  it("returns only the Admission and Reason of the user's own referrals: no PSA, Echo or other referrers' data", async () => {
    const bruno = scopeReferrals(all, { email: "bruno.diaz@tallertechnologies.com", isAdmin: false });
    const admissions = await getAdmissions(bruno, all, () => mockPsaClient, () => mockEchoClient);

    expect([...admissions.keys()].sort()).toEqual(bruno.map((r) => r.row).sort());
    for (const a of admissions.values()) {
      expect(Object.keys(a).sort()).toEqual(a.status === "rejected" ? ["reason", "status"] : ["status"]);
    }
    const text = JSON.stringify([...admissions.values()]);
    for (const leaked of ["ana.torres", "Ana Torres", "Taller Recruitment", "Rejected by Client", "c-102", "camila.torres@example.com", "linkedin"]) {
      expect(text).not.toContain(leaked);
    }
  });

  it("shows 'pending' for every referral when Taller PSA fails, and still answers", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failing: PsaClient = { isTalent: async () => Promise.reject(new Error("PSA down")) };
    const admissions = await getAdmissions(all, all, () => failing, () => mockEchoClient);
    expect([...admissions.values()].every((a) => a.status === "pending")).toBe(true);
  });

  it("shows 'pending' when Echo fails, unless rules 1 to 3 already reject", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    // Past the Echo cache, so Echo is asked again.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + (echoCacheSeconds + 1) * 1000);
    const failing: EchoClient = { ...mockEchoClient, findCandidate: async () => Promise.reject(new Error("Echo down")) };
    const admissions = await getAdmissions(all, all, () => mockPsaClient, () => failing);
    expect(byName(admissions, all)).toMatchObject({
      "Lucía Fernández (Ana Torres)": { status: "pending" },
      "Mateo Gómez (Bruno Díaz)": { status: "pending" },
      "Javier Ruiz (Ana Torres)": rejected(rejectionReasons.outsideLatinAmerica),
      "Camila Torres (Bruno Díaz)": rejected(rejectionReasons.workedAtTaller),
    });
  });

  it("shows 'pending' when Taller PSA is not configured", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const admissions = await getAdmissions(all.slice(0, 1), all, () => {
      throw new Error("Taller PSA is not configured: missing PSA_API_URL");
    }, () => mockEchoClient);
    expect([...admissions.values()]).toEqual([{ status: "pending" }]);
  });
});
