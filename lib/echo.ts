import { matchCandidate, type CandidateIdentity } from "@/lib/candidate-match";
import { shouldUseMockData } from "@/lib/data-mode";
import { mockEcho } from "@/mock/echo";

/** A candidate in Echo, Taller's ATS. */
export type EchoCandidate = CandidateIdentity & { id: string };

/** One hiring process of a candidate. `stage` is Echo's stage name, as is. */
export type EchoProcess = {
  role: string;
  stage: string;
  /** Who brought the candidate in, e.g. 'Taller Recruitment' or 'Taller Referral'. */
  source: string;
  /** ISO date-time. */
  createdAt: string;
};

export type EchoRole = {
  id: string;
  title: string;
  jobDescription: string;
  requirements: string;
  priority: string;
};

/** The only way the app reaches Echo. Server only. */
export interface EchoClient {
  /** Looks up by email, then LinkedIn URL, then normalized name; first match wins. */
  findCandidate(identity: CandidateIdentity): Promise<EchoCandidate | null>;
  listProcesses(candidateId: string): Promise<EchoProcess[]>;
  listOpenRoles(): Promise<EchoRole[]>;
}

/**
 * Echo's HTTP API. The API is not documented yet: paths and field names live only here
 * (`paths` and the `to*` mappers), so they can be adjusted once it is confirmed.
 */
export function httpEchoClient(baseUrl: string, token: string): EchoClient {
  const paths = {
    candidates: (key: keyof CandidateIdentity, value: string) => `/candidates?${new URLSearchParams({ [key]: value })}`,
    processes: (candidateId: string) => `/candidates/${encodeURIComponent(candidateId)}/processes`,
    openRoles: "/roles?status=open",
  };
  type Raw = Record<string, unknown>;
  const str = (v: unknown) => (v == null ? "" : String(v));
  const toCandidate = (c: Raw): EchoCandidate => ({
    id: str(c.id),
    name: str(c.full_name),
    email: str(c.email),
    linkedin: str(c.linkedin_url),
  });
  const toProcess = (p: Raw): EchoProcess => ({
    role: str(p.role_title),
    stage: str(p.stage_name),
    source: str(p.source),
    createdAt: str(p.created_at),
  });
  const toRole = (r: Raw): EchoRole => ({
    id: str(r.id),
    title: str(r.title),
    jobDescription: str(r.job_description),
    requirements: str(r.requirements),
    priority: str(r.priority),
  });

  async function get(path: string): Promise<Raw[]> {
    const res = await fetch(`${baseUrl.replace(/\/+$/, "")}${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    // The path is safe to report; the token only travels in the header.
    if (!res.ok) throw new Error(`Echo API answered ${res.status} for ${path.split("?")[0]}`);
    const body = await res.json();
    return Array.isArray(body) ? body : (body?.data ?? []);
  }

  return {
    async findCandidate(identity) {
      // Ask Echo by each identifier in order, and confirm the match with our own normalization.
      for (const key of ["email", "linkedin", "name"] as const) {
        if (!identity[key].trim()) continue;
        const found = matchCandidate((await get(paths.candidates(key, identity[key].trim()))).map(toCandidate), {
          email: "",
          linkedin: "",
          name: "",
          [key]: identity[key],
        });
        if (found) return found;
      }
      return null;
    },
    listProcesses: async (candidateId) => (await get(paths.processes(candidateId))).map(toProcess),
    listOpenRoles: async () => (await get(paths.openRoles)).map(toRole),
  };
}

/** In-memory Echo for demo mode and local development. */
export const mockEchoClient: EchoClient = {
  findCandidate: async (identity) => matchCandidate(mockEcho.candidates, identity),
  listProcesses: async (candidateId) => mockEcho.processes[candidateId] ?? [],
  listOpenRoles: async () => mockEcho.openRoles,
};

/**
 * The Echo client for this environment: the mock in demo mode or, outside production, when
 * ECHO_API_URL / ECHO_API_TOKEN are missing (see `lib/data-mode.ts`). Throws in production
 * without them.
 */
export function getEchoClient(): EchoClient {
  const url = process.env.ECHO_API_URL;
  const token = process.env.ECHO_API_TOKEN;
  if (shouldUseMockData(!!url && !!token)) return mockEchoClient;
  if (!url || !token) {
    const missing = [!url && "ECHO_API_URL", !token && "ECHO_API_TOKEN"];
    throw new Error(`Echo is not configured: missing ${missing.filter(Boolean).join(" and ")}`);
  }
  return httpEchoClient(url, token);
}
