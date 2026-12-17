import { echoCacheSeconds, echoConcurrency } from "@/config/echo";
import { identityKeys, type CandidateIdentity } from "@/lib/candidate-match";
import { forEachConcurrently } from "@/lib/concurrency";
import { getEchoClient, type EchoClient, type EchoProcess } from "@/lib/echo";
import type { Referral } from "@/lib/referrals";

/**
 * One role pipeline of the candidate, as the 'Echo roles' column shows it. Only these fields reach the
 * browser, except `roleId`: the server uses it to attach the computed match and never renders it.
 */
export type EchoRoleEntry = Pick<EchoProcess, "roleId" | "role" | "stage" | "positionStatus" | "echoRating">;

/** What the 'Echo roles' column shows for one referral. */
export type EchoRoles =
  | { status: "inEcho"; entries: EchoRoleEntry[] }
  | { status: "notInEcho" }
  | { status: "unavailable" };

/** The candidate's Echo processes; none when the candidate is not in Echo. */
async function lookUpProcesses(client: EchoClient, identity: CandidateIdentity): Promise<EchoProcess[]> {
  const candidate = await client.findCandidate(identity);
  return candidate ? client.listProcesses(candidate.id) : [];
}

const statusOrder: Record<EchoProcess["positionStatus"], number> = { open: 0, on_hold: 1, filled: 2, closed: 2 };

/**
 * One entry per role pipeline, from the candidate's most recent process in that role: Open, then
 * On hold, then Filled/Closed, most recent first within each group.
 */
export function rolePipelines(processes: EchoProcess[]): EchoRoles {
  if (!processes.length) return { status: "notInEcho" };
  const byRole = new Map<string, EchoProcess>();
  for (const p of [...processes].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))) {
    const key = p.roleId || p.role;
    if (!byRole.has(key)) byRole.set(key, p);
  }
  const entries = [...byRole.values()]
    .sort((a, b) => statusOrder[a.positionStatus] - statusOrder[b.positionStatus]) // stable: keeps newest first
    .map(({ roleId, role, stage, positionStatus, echoRating }) => ({ roleId, role, stage, positionStatus, echoRating }));
  return { status: "inEcho", entries };
}

/** Per-instance cache: answers are reused for at most `echoCacheSeconds`; failures are not kept. */
const cache = new Map<string, { expiresAt: number; value: Promise<EchoProcess[]> }>();

function cachedProcesses(client: EchoClient, identity: CandidateIdentity): Promise<EchoProcess[]> {
  const key = JSON.stringify(identityKeys.map(([k, normalize]) => normalize(identity[k])));
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;
  const value = lookUpProcesses(client, identity);
  cache.set(key, { expiresAt: Date.now() + echoCacheSeconds * 1000, value });
  value.catch(() => cache.delete(key));
  return value;
}

/**
 * Each referral's candidate Echo processes, by sheet row; `null` when Echo could not be asked.
 * Never throws: failures are logged by message only (no request headers, so no token).
 */
export async function getEchoProcesses(
  referrals: Referral[],
  getClient: () => EchoClient = getEchoClient,
): Promise<Map<number, EchoProcess[] | null>> {
  const processes = new Map<number, EchoProcess[] | null>();
  let client: EchoClient;
  try {
    client = getClient();
  } catch (error) {
    console.error("Echo is unavailable:", error instanceof Error ? error.message : String(error));
    for (const r of referrals) processes.set(r.row, null);
    return processes;
  }

  await forEachConcurrently(referrals, echoConcurrency, async (r) => {
    try {
      processes.set(r.row, await cachedProcesses(client, { email: r.candidateEmail, linkedin: r.linkedin, name: r.candidateName }));
    } catch (error) {
      console.error(`Echo lookup failed for sheet row ${r.row}:`, error instanceof Error ? error.message : String(error));
      processes.set(r.row, null);
    }
  });
  return processes;
}

/** Each referral's Echo role pipelines, by sheet row. Never throws: a failed lookup shows as 'unavailable'. */
export async function getEchoRoles(
  referrals: Referral[],
  getClient: () => EchoClient = getEchoClient,
): Promise<Map<number, EchoRoles>> {
  const processes = await getEchoProcesses(referrals, getClient);
  return new Map(
    referrals.map((r): [number, EchoRoles] => {
      const p = processes.get(r.row);
      return [r.row, p ? rolePipelines(p) : { status: "unavailable" }];
    }),
  );
}
