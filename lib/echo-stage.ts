import { echoCacheSeconds, echoConcurrency } from "@/config/echo";
import { identityKeys, type CandidateIdentity } from "@/lib/candidate-match";
import { getEchoClient, type EchoClient } from "@/lib/echo";
import type { Referral } from "@/lib/referrals";

/** What the 'Current stage' column shows for one referral. */
export type CurrentStage =
  | { status: "inEcho"; stage: string; role: string }
  | { status: "notInEcho" }
  | { status: "unavailable" };

/** The stage of the candidate's most recent Echo process, as Echo names it. */
async function lookUpStage(client: EchoClient, identity: CandidateIdentity): Promise<CurrentStage> {
  const candidate = await client.findCandidate(identity);
  if (!candidate) return { status: "notInEcho" };
  const processes = await client.listProcesses(candidate.id);
  const latest = processes.reduce<(typeof processes)[number] | null>(
    (best, p) => (!best || Date.parse(p.createdAt) > Date.parse(best.createdAt) ? p : best),
    null,
  );
  return latest ? { status: "inEcho", stage: latest.stage, role: latest.role } : { status: "notInEcho" };
}

/** Per-instance cache: answers are reused for at most `echoCacheSeconds`; failures are not kept. */
const cache = new Map<string, { expiresAt: number; value: Promise<CurrentStage> }>();

function cachedStage(client: EchoClient, identity: CandidateIdentity): Promise<CurrentStage> {
  const key = JSON.stringify(identityKeys.map(([k, normalize]) => normalize(identity[k])));
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;
  const value = lookUpStage(client, identity);
  cache.set(key, { expiresAt: Date.now() + echoCacheSeconds * 1000, value });
  value.catch(() => cache.delete(key));
  return value;
}

/**
 * The current Echo stage of each referral, by sheet row. Never throws: a failed lookup shows
 * as 'unavailable' and is logged by message only (no request headers, so no token).
 */
export async function getCurrentStages(
  referrals: Referral[],
  getClient: () => EchoClient = getEchoClient,
): Promise<Map<number, CurrentStage>> {
  const stages = new Map<number, CurrentStage>();
  let client: EchoClient;
  try {
    client = getClient();
  } catch (error) {
    console.error("Echo is unavailable:", error instanceof Error ? error.message : String(error));
    for (const r of referrals) stages.set(r.row, { status: "unavailable" });
    return stages;
  }

  let next = 0;
  async function worker() {
    while (next < referrals.length) {
      const r = referrals[next++];
      try {
        stages.set(r.row, await cachedStage(client, { email: r.candidateEmail, linkedin: r.linkedin, name: r.candidateName }));
      } catch (error) {
        console.error(`Echo lookup failed for sheet row ${r.row}:`, error instanceof Error ? error.message : String(error));
        stages.set(r.row, { status: "unavailable" });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(echoConcurrency, referrals.length) }, worker));
  return stages;
}
