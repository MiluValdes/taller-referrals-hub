import { psaConcurrency } from "@/config/admission";
import { matchCandidate, type CandidateIdentity } from "@/lib/candidate-match";
import { forEachConcurrently } from "@/lib/concurrency";
import { shouldUseMockData } from "@/lib/data-mode";
import type { Referral } from "@/lib/referrals";
import { mockPsaTalents } from "@/mock/psa";

/** The only way the app reaches Taller PSA's Talents Database. Server only. */
export interface PsaClient {
  /** Whether the person is a current or former Taller talent, by email, then LinkedIn URL, then normalized name. */
  isTalent(identity: CandidateIdentity): Promise<boolean>;
}

/**
 * Taller PSA's HTTP API. The API is not documented yet: paths and field names live only here
 * (`path` and `toIdentity`), so they can be adjusted once it is confirmed.
 */
export function httpPsaClient(baseUrl: string, token: string): PsaClient {
  const path = (key: keyof CandidateIdentity, value: string) => `/talents?${new URLSearchParams({ [key]: value })}`;
  type Raw = Record<string, unknown>;
  const str = (v: unknown) => (v == null ? "" : String(v));
  const toIdentity = (t: Raw): CandidateIdentity => ({
    name: str(t.full_name),
    email: str(t.email),
    linkedin: str(t.linkedin_url),
  });

  async function get(p: string): Promise<Raw[]> {
    const res = await fetch(`${baseUrl.replace(/\/+$/, "")}${p}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    // The path is safe to report; the token only travels in the header.
    if (!res.ok) throw new Error(`Taller PSA API answered ${res.status} for ${p.split("?")[0]}`);
    const body = await res.json();
    return Array.isArray(body) ? body : (body?.data ?? []);
  }

  return {
    async isTalent(identity) {
      // Ask by each identifier in order, and confirm the match with our own normalization.
      for (const key of ["email", "linkedin", "name"] as const) {
        if (!identity[key].trim()) continue;
        const talents = (await get(path(key, identity[key].trim()))).map(toIdentity);
        if (matchCandidate(talents, { email: "", linkedin: "", name: "", [key]: identity[key] })) return true;
      }
      return false;
    },
  };
}

/** In-memory Talents Database for demo mode and local development. */
export const mockPsaClient: PsaClient = {
  isTalent: async (identity) => matchCandidate(mockPsaTalents, identity) !== null,
};

/**
 * The Taller PSA client for this environment: the mock in demo mode or, outside production,
 * when PSA_API_URL / PSA_API_TOKEN are missing (see `lib/data-mode.ts`). Throws in production
 * without them.
 */
export function getPsaClient(): PsaClient {
  const url = process.env.PSA_API_URL;
  const token = process.env.PSA_API_TOKEN;
  if (shouldUseMockData(!!url && !!token)) return mockPsaClient;
  if (!url || !token) {
    const missing = [!url && "PSA_API_URL", !token && "PSA_API_TOKEN"];
    throw new Error(`Taller PSA is not configured: missing ${missing.filter(Boolean).join(" and ")}`);
  }
  return httpPsaClient(url, token);
}

/**
 * Whether each referral's candidate is a current or former talent, by sheet row; `null` when
 * Taller PSA could not be asked. Never throws: failures are logged by message only.
 */
export async function getTalentChecks(
  referrals: Referral[],
  getClient: () => PsaClient = getPsaClient,
): Promise<Map<number, boolean | null>> {
  const checks = new Map<number, boolean | null>();
  let client: PsaClient;
  try {
    client = getClient();
  } catch (error) {
    console.error("Taller PSA is unavailable:", error instanceof Error ? error.message : String(error));
    for (const r of referrals) checks.set(r.row, null);
    return checks;
  }

  await forEachConcurrently(referrals, psaConcurrency, async (r) => {
    try {
      checks.set(r.row, await client.isTalent({ email: r.candidateEmail, linkedin: r.linkedin, name: r.candidateName }));
    } catch (error) {
      console.error(`Taller PSA lookup failed for sheet row ${r.row}:`, error instanceof Error ? error.message : String(error));
      checks.set(r.row, null);
    }
  });
  return checks;
}
