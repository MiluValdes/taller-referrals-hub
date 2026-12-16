import type { Session } from "next-auth";
import { afterEach, describe, expect, it, vi, type Mock } from "vitest";
import { auth } from "@/auth";
import { requireUser } from "@/lib/session";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));
vi.mock("@/config/access", () => ({
  allowedDomains: ["tallertechnologies.net", "tallertechnologies.com"],
  adminEmails: [" Recruiter@TallerTechnologies.net "],
}));

const authMock = auth as unknown as Mock<() => Promise<Session | null>>;

function signInAs(email: string) {
  authMock.mockResolvedValue({ user: { email, name: "Test" }, expires: "2099-01-01T00:00:00.000Z" });
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("requireUser", () => {
  it("reports an allowlisted email as admin, whatever its case or spaces", async () => {
    signInAs("recruiter@tallertechnologies.net");
    await expect(requireUser()).resolves.toEqual({
      email: "recruiter@tallertechnologies.net",
      name: "Test",
      isAdmin: true,
    });

    signInAs("RECRUITER@tallertechnologies.NET");
    expect((await requireUser()).isAdmin).toBe(true);
  });

  it("reports any other email as not admin", async () => {
    signInAs("ana.torres@tallertechnologies.net");
    expect((await requireUser()).isAdmin).toBe(false);
  });

  it("treats the sample admin as admin only in demo mode", async () => {
    signInAs("rita.recruiter@tallertechnologies.net");
    expect((await requireUser()).isAdmin).toBe(false);

    vi.stubEnv("DEMO_MODE", "true");
    expect((await requireUser()).isAdmin).toBe(true);
  });

  it("redirects to sign-in without a session", async () => {
    authMock.mockResolvedValue(null);
    await expect(requireUser()).rejects.toThrow("redirect:/sign-in");
  });
});
