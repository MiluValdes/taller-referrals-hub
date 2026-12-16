import { afterEach, describe, expect, it, vi } from "vitest";
import { getTalentChecks, httpPsaClient, mockPsaClient } from "@/lib/psa";
import type { Referral } from "@/lib/referrals";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const nobody = { email: "", linkedin: "", name: "" };

describe("mockPsaClient", () => {
  it("finds a former talent by email, LinkedIn URL or normalized name", async () => {
    expect(await mockPsaClient.isTalent({ ...nobody, email: " Camila.Torres@example.com" })).toBe(true);
    expect(await mockPsaClient.isTalent({ ...nobody, linkedin: "linkedin.com/in/Martin-Acosta/" })).toBe(true);
    expect(await mockPsaClient.isTalent({ ...nobody, name: "martin  acosta" })).toBe(true);
    expect(await mockPsaClient.isTalent({ email: "new@example.com", linkedin: "", name: "New Person" })).toBe(false);
  });
});

describe("httpPsaClient", () => {
  it("asks by email, then LinkedIn, then name, and confirms the match", async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        urls.push(url);
        const body = url.includes("name=") ? [{ full_name: "José Pérez", email: null, linkedin_url: null }] : [];
        return Response.json({ data: body });
      }),
    );
    const client = httpPsaClient("https://psa.example.com/api/", "t");
    expect(await client.isTalent({ email: "jp@example.com", linkedin: "linkedin.com/in/jp", name: "jose perez" })).toBe(true);
    expect(urls.map((u) => new URL(u).search.split("=")[0])).toEqual(["?email", "?linkedin", "?name"]);
  });

  it("with Taller PSA failing, marks rows unknown and never logs the token", async () => {
    const token = "secret-psa-token-123";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("boom", { status: 503 })));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = { row: 2, candidateEmail: "a@example.com", linkedin: "", candidateName: "A" } as Referral;

    const checks = await getTalentChecks([r], () => httpPsaClient("https://psa.example.com", token));
    expect(checks.get(2)).toBeNull();
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain(token);
  });
});
