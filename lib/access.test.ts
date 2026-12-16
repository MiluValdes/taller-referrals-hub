import { describe, expect, it } from "vitest";
import { isAdminEmail, isAllowedEmail } from "@/lib/access";

describe("isAllowedEmail", () => {
  it("accepts both Taller domains, case-insensitively", () => {
    expect(isAllowedEmail("ana@tallertechnologies.net")).toBe(true);
    expect(isAllowedEmail("bruno@tallertechnologies.com")).toBe(true);
    expect(isAllowedEmail("Ana@TallerTechnologies.NET")).toBe(true);
  });

  it("rejects other domains and look-alikes", () => {
    expect(isAllowedEmail("someone@gmail.com")).toBe(false);
    expect(isAllowedEmail("tallertechnologies.net@gmail.com")).toBe(false);
    expect(isAllowedEmail("x@evil-tallertechnologies.net")).toBe(false);
    expect(isAllowedEmail("x@sub.tallertechnologies.net")).toBe(false);
    expect(isAllowedEmail("x@tallertechnologies.net.evil.com")).toBe(false);
  });

  it("rejects missing emails", () => {
    expect(isAllowedEmail(undefined)).toBe(false);
    expect(isAllowedEmail(null)).toBe(false);
    expect(isAllowedEmail("")).toBe(false);
  });
});

describe("isAdminEmail", () => {
  const admins = ["recruiter@tallertechnologies.net"];

  it("reports allowlisted emails as admin, ignoring case and surrounding spaces", () => {
    expect(isAdminEmail("recruiter@tallertechnologies.net", admins)).toBe(true);
    expect(isAdminEmail("  Recruiter@TallerTechnologies.net ", admins)).toBe(true);
    expect(isAdminEmail("recruiter@tallertechnologies.net", [" RECRUITER@tallertechnologies.net "])).toBe(
      true,
    );
  });

  it("does not report other emails as admin", () => {
    expect(isAdminEmail("ana@tallertechnologies.net", admins)).toBe(false);
    expect(isAdminEmail("recruiter@tallertechnologies.com", admins)).toBe(false);
  });

  it("reports the configured recruiters as admin with the default list, and no one else", () => {
    expect(isAdminEmail("milagros.valdes@tallertechnologies.net")).toBe(true);
    expect(isAdminEmail("victoria.sarmiento@tallertechnologies.net")).toBe(true);
    expect(isAdminEmail("rosario.valdes@tallertechnologies.net")).toBe(true);
    expect(isAdminEmail("ana@tallertechnologies.net")).toBe(false);
    expect(isAdminEmail("milagros.valdes@tallertechnologies.com")).toBe(false);
  });
});
