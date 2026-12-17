import { describe, expect, it } from "vitest";
import { columnHeaders, tableColumns } from "@/config/table";

const headers = (showReferrer: boolean) => ["candidate" as const, ...tableColumns(showReferrer)].map((k) => columnHeaders[k]);

describe("referrals table headers", () => {
  it("shows the referrer view's headers in order", () => {
    expect(headers(false)).toEqual([
      "Candidate",
      "Referred for",
      "Selection Processes",
      "Best fit",
      "Admission to the Program",
      "Reason",
    ]);
  });

  it("puts Referrer right after Candidate for admins", () => {
    expect(headers(true)).toEqual([
      "Candidate",
      "Referrer",
      "Referred for",
      "Selection Processes",
      "Best fit",
      "Admission to the Program",
      "Reason",
    ]);
  });

  it("has no Submitted, Country, Main skills or other replaced header columns", () => {
    for (const showReferrer of [false, true]) {
      for (const old of ["Submitted", "Country", "Main skills", "Selection Processes History", "Echo roles", "Admission"]) {
        expect(headers(showReferrer)).not.toContain(old);
      }
    }
  });
});
