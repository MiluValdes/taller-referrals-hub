import { matchCandidate, type CandidateIdentity } from "@/lib/candidate-match";
import type { MatchScore } from "@/config/suggestion";
import { shouldUseMockData } from "@/lib/data-mode";
import { mockEcho } from "@/mock/echo";

/** A candidate in Echo, Taller's ATS. */
export type EchoCandidate = CandidateIdentity & { id: string };

/** A position's own status in Echo. */
export type PositionStatus = "open" | "on_hold" | "filled" | "closed";

/**
 * One hiring process of a candidate. `stage` is Echo's stage name, as is: when the position is
 * filled or closed, Echo leaves it frozen at the last stage reached.
 */
export type EchoProcess = {
  roleId: string;
  role: string;
  stage: string;
  positionStatus: PositionStatus;
  /** Echo's own 1–5 rating of the candidate for this role; null when Echo has none. */
  echoRating: MatchScore | null;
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
  status: PositionStatus;
};

/** The only way the app reaches Echo. Server only. */
export interface EchoClient {
  /** Looks up by email, then LinkedIn URL, then normalized name; first match wins. */
  findCandidate(identity: CandidateIdentity): Promise<EchoCandidate | null>;
  listProcesses(candidateId: string): Promise<EchoProcess[]>;
  listOpenRoles(): Promise<EchoRole[]>;
  /** Any role, whatever its status; null when Echo has no role with that id. */
  getRole(roleId: string): Promise<EchoRole | null>;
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
    role: (roleId: string) => `/roles/${encodeURIComponent(roleId)}`,
  };
  type Raw = Record<string, unknown>;
  const str = (v: unknown) => (v == null ? "" : String(v));
  const toCandidate = (c: Raw): EchoCandidate => ({
    id: str(c.id),
    name: str(c.full_name),
    email: str(c.email),
    linkedin: str(c.linkedin_url),
  });
  const statuses: Record<string, PositionStatus> = { open: "open", on_hold: "on_hold", filled: "filled", closed: "closed" };
  const toStatus = (v: unknown): PositionStatus => {
    const status = statuses[str(v).trim().toLowerCase().replace(/[\s-]+/g, "_")];
    if (status) return status;
    console.warn(`Unknown Echo position status ${JSON.stringify(v)}; treated as closed`);
    return "closed";
  };
  const toRating = (v: unknown): MatchScore | null => {
    const n = v == null || v === "" ? NaN : Number(v);
    return Number.isInteger(n) && n >= 1 && n <= 5 ? (n as MatchScore) : null;
  };
  const toProcess = (p: Raw): EchoProcess => ({
    roleId: str(p.role_id),
    role: str(p.role_title),
    stage: str(p.stage_name),
    positionStatus: toStatus(p.role_status),
    echoRating: toRating(p.rating),
    source: str(p.source),
    createdAt: str(p.created_at),
  });
  const toRole = (r: Raw): EchoRole => ({
    id: str(r.id),
    title: str(r.title),
    jobDescription: str(r.job_description),
    requirements: str(r.requirements),
    priority: str(r.priority),
    status: toStatus(r.status),
  });

  /** Echo's JSON answer; null for a 404 when `missingIsNull`. */
  async function request(path: string, missingIsNull = false) {
    const res = await fetch(`${baseUrl.replace(/\/+$/, "")}${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (missingIsNull && res.status === 404) return null;
    // The path is safe to report; the token only travels in the header.
    if (!res.ok) throw new Error(`Echo API answered ${res.status} for ${path.split("?")[0]}`);
    return res.json();
  }

  async function get(path: string): Promise<Raw[]> {
    const body = await request(path);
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
    async getRole(roleId) {
      const body = await request(paths.role(roleId), true);
      return body ? toRole(body.data ?? body) : null;
    },
  };
}

/** In-memory Echo for demo mode and local development. */
export const mockEchoClient: EchoClient = {
  findCandidate: async (identity) => matchCandidate(mockEcho.candidates, identity),
  listProcesses: async (candidateId) => mockEcho.processes[candidateId] ?? [],
  listOpenRoles: async () => mockEcho.openRoles,
  getRole: async (roleId) => [...mockEcho.openRoles, ...mockEcho.otherRoles].find((r) => r.id === roleId) ?? null,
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
