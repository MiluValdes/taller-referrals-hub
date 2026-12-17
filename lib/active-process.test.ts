import { describe, expect, it } from "vitest";
import { activeFirst, isActiveProcess } from "@/lib/active-process";

describe("isActiveProcess", () => {
  it("is active on an Open position at a non-final stage", () => {
    expect(isActiveProcess({ positionStatus: "open", stage: "Technical Interview Scheduled" })).toBe(true);
  });

  it("is active on an On hold position at a non-final stage", () => {
    expect(isActiveProcess({ positionStatus: "on_hold", stage: "Offer Sent" })).toBe(true);
  });

  it("is inactive at a final stage, whatever the case or spaces", () => {
    expect(isActiveProcess({ positionStatus: "open", stage: "Withdrew" })).toBe(false);
    expect(isActiveProcess({ positionStatus: "open", stage: " rejected by client " })).toBe(false);
    expect(isActiveProcess({ positionStatus: "on_hold", stage: "HIRED" })).toBe(false);
  });

  it("is inactive on a closed or filled position", () => {
    expect(isActiveProcess({ positionStatus: "closed", stage: "Presented to Client" })).toBe(false);
    expect(isActiveProcess({ positionStatus: "filled", stage: "1st Client Interview Scheduled" })).toBe(false);
  });
});

describe("activeFirst", () => {
  it("moves active processes first and keeps the order otherwise", () => {
    const entries = [
      { id: 1, positionStatus: "open" as const, stage: "Rejected" },
      { id: 2, positionStatus: "closed" as const, stage: "Presented to Client" },
      { id: 3, positionStatus: "on_hold" as const, stage: "Offer Sent" },
      { id: 4, positionStatus: "filled" as const, stage: "Withdrew" },
      { id: 5, positionStatus: "open" as const, stage: "Screened Candidate to be Reviewed" },
    ];
    expect(activeFirst(entries).map((e) => e.id)).toEqual([3, 5, 1, 2, 4]);
  });
});
