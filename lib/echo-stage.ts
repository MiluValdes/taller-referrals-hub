import { echoCacheSeconds, echoConcurrency } from "@/config/echo";
import { identityKeys, type CandidateIdentity } from "@/lib/candidate-match";
import { forEachConcurrently } from "@/lib/concurrency";
import { getEchoClient, type EchoClient, type EchoProcess } from "@/lib/echo";
import type { Referral } from "@/lib/referrals";

/** What the 'Current stage' column shows for one referral. */
export type CurrentStage =
  | { status: "inEcho"; stage: string; role: string }
  | { status: "notInEcho" }
  | { status: "unavailable" };

/** The candidate's Echo processes; none when the candidate is not in Echo. */
async function lookUpProcesses(client: EchoClient, identity: CandidateIdentity): Promise<EchoProcess[]> {
  const candidate = await client.findCandidate(identity);
  return candidate ? client.listProcesses(candidate.id) : [];
}

/** The stage of the candidate's most recent Echo process, as Echo names it. */
function latestStage(processes: EchoProcess[]): CurrentStage {
  const latest = processes.reduce<EchoProcess | null>(
    (best, p) => (!best || Date.parse(p.createdAt) > Date.parse(best.createdAt) ? p : best),
    null,
  );
  return latest ? { status: "inEcho", stage: latest.stage, role: latest.role } : { status: "notInEcho" };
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

/** The current Echo stage of each referral, by sheet row. Never throws: a failed lookup shows as 'unavailable'. */
export async function getCurrentStages(
  referrals: Referral[],
  getClient: () => EchoClient = getEchoClient,
): Promise<Map<number, CurrentStage>> {
  const processes = await getEchoProcesses(referrals, getClient);
  return new Map(
    referrals.map((r): [number, CurrentStage] => {
      const p = processes.get(r.row);
      return [r.row, p ? latestStage(p) : { status: "unavailable" }];
    }),
  );
}
