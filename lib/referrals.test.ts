import { describe, expect, it } from "vitest";
import { referralColumns } from "@/config/sheet";
import { listReferrers, parseReferralSheet, referredFor, scopeReferrals, type Referral } from "@/lib/referrals";
import { mockReferralSheet } from "@/mock/referral-sheet";

const all = parseReferralSheet(mockReferralSheet);
const ana = { email: "ana.torres@tallertechnologies.net", isAdmin: false };
const admin = { email: "rita.recruiter@tallertechnologies.net", isAdmin: true };

const referral = (referrerEmail: string): Referral => ({
  row: 2,
  submittedAt: "2026-12-01T00:00:00.000Z",
  candidateName: "C",
  candidateEmail: "",
  position: "",
  country: "",
  linkedin: "",
  cv: "",
  primarySkill: "",
  referrerName: "",
  referrerEmail,
});

describe("parseReferralSheet", () => {
  it("finds columns by header text, whatever their order, case, spaces or apostrophe style", () => {
    const fields = Object.entries(referralColumns).reverse();
    const headerRow = ["Notas", ...fields.map(([, h]) => `  ${h.toUpperCase().replace("'", "\u2019")} `)];
    const dataRow = ["secret note", ...fields.map(([field]) => (field === "timestamp" ? 46000 : field))];

    const [r] = parseReferralSheet([headerRow, dataRow]);
    expect(r.candidateName).toBe("candidateName");
    expect(r.referrerEmail).toBe("referrerEmail");
    expect(r.primarySkill).toBe("primarySkill");
    expect(r.row).toBe(2);
  });

  it("reads only the ten configured columns", () => {
    const keys = Object.keys(all[0]).filter((k) => k !== "row" && k !== "submittedAt");
    expect(keys.sort()).toEqual(Object.keys(referralColumns).filter((k) => k !== "timestamp").sort());
    const text = JSON.stringify(all);
    for (const internal of ["Lives outside Latin America", "Outside LATAM", "Duplicate of Ana", "Waiting for CV", "Strong frontend"]) {
      expect(text).not.toContain(internal);
    }
  });

  it("names the missing required headers", () => {
    const headers = mockReferralSheet[0].filter((h) => h !== "Email Address" && h !== "Timestamp");
    expect(() => parseReferralSheet([headers])).toThrow(/"Timestamp", "Email Address"/);
  });

  it("converts the timestamp serial to a date and lists newest first", () => {
    expect(all[0].candidateName).toBe("Andrés Castillo");
    expect(all[0].submittedAt).toBe("2026-12-12T09:55:00.000Z");
    const dates = all.map((r) => r.submittedAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("skips blank rows", () => {
    expect(all).toHaveLength(mockReferralSheet.length - 2);
  });
});

describe("scopeReferrals", () => {
  it("matches the referrer email ignoring case and surrounding spaces", () => {
    const rows = [referral(" Ana@TallerTechnologies.net "), referral("bruno@tallertechnologies.net")];
    expect(scopeReferrals(rows, { email: "ana@tallertechnologies.net", isAdmin: false })).toEqual([rows[0]]);
  });

  it("gives a referrer exactly their own rows", () => {
    const mine = scopeReferrals(all, ana);
    expect(mine.map((r) => r.candidateName)).toEqual(["Diego Silva", "Javier Ruiz", "Lucía Fernández"]);
  });

  it("ignores a referrer filter from a non-admin", () => {
    expect(scopeReferrals(all, ana, "bruno.diaz@tallertechnologies.com")).toEqual(scopeReferrals(all, ana));
  });

  it("gives a referrer with no rows an empty list", () => {
    expect(scopeReferrals(all, { email: "nobody@tallertechnologies.net", isAdmin: false })).toEqual([]);
  });

  it("gives an admin every row, or one referrer's rows when filtered", () => {
    expect(scopeReferrals(all, admin)).toEqual(all);
    const bruno = scopeReferrals(all, admin, " Bruno.Diaz@tallertechnologies.com");
    expect(bruno).toHaveLength(3);
    expect(bruno.every((r) => r.referrerName === "Bruno Díaz")).toBe(true);
  });
});

describe("listReferrers", () => {
  it("lists each referrer once, by normalized email, sorted by name", () => {
    expect(listReferrers(all)).toEqual([
      { email: "ana.torres@tallertechnologies.net", name: "Ana Torres" },
      { email: "bruno.diaz@tallertechnologies.com", name: "Bruno Díaz" },
      { email: "carla.mendez@tallertechnologies.net", name: "Carla Méndez" },
    ]);
  });
});

describe("referredFor", () => {
  it("shows the position chosen in the form", () => {
    expect(referredFor({ ...referral(""), position: "Data Engineer" })).toBe("Data Engineer");
  });

  it.each(["", "   "])("shows 'Not specified' for an empty position (%j)", (position) => {
    expect(referredFor({ ...referral(""), position })).toBe("Not specified");
  });
});
