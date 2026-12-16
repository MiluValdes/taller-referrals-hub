import { rejectionReasons, tallerSources } from "@/config/admission";
import { latinAmericaAliases, latinAmericaCountries } from "@/config/latin-america";
import { matchCandidate, normalizeEmail, normalizeName, type CandidateIdentity } from "@/lib/candidate-match";
import { getEchoClient, type EchoClient, type EchoProcess } from "@/lib/echo";
import { getEchoProcesses } from "@/lib/echo-stage";
import { getPsaClient, getTalentChecks, type PsaClient } from "@/lib/psa";
import type { Referral } from "@/lib/referrals";

/** Whether a referral counts for the Referrals Program. The only admission data that reaches the browser. */
export type Admission =
  | { status: "accepted" }
  | { status: "rejected"; reason: (typeof rejectionReasons)[keyof typeof rejectionReasons] }
  | { status: "pending" };

const latinAmerica = new Set([...latinAmericaCountries, ...latinAmericaAliases].map(normalizeName));
const sources = new Set(tallerSources.map(normalizeName));

const identityOf = (r: Referral): CandidateIdentity => ({ email: r.candidateEmail, linkedin: r.linkedin, name: r.candidateName });

/** Rule 2. A blank country is not rejected: there is nothing to say they live outside. */
const livesOutsideLatinAmerica = (r: Referral) => !!normalizeName(r.country) && !latinAmerica.has(normalizeName(r.country));

/** Rule 3: the earliest submission of the same candidate (by email, LinkedIn or name) came from another referrer. */
function referredByAnother(r: Referral, all: Referral[]): boolean {
  const earliest = all
    .filter((o) => o === r || matchCandidate([identityOf(o)], identityOf(r)))
    .reduce((best, o) => (o.submittedAt < best.submittedAt ? o : best), r);
  return normalizeEmail(earliest.referrerEmail) !== normalizeEmail(r.referrerEmail);
}

/** Rule 4: an Echo process created before the referral, brought in by a Taller source other than 'Taller Referral'. */
const inCandidateDatabase = (r: Referral, processes: EchoProcess[]) =>
  processes.some((p) => Date.parse(p.createdAt) < Date.parse(r.submittedAt) && sources.has(normalizeName(p.source)));

/**
 * The Referrals Program rules, checked in order; the first that applies gives the reason.
 * `isTalent` (Taller PSA) and `echoProcesses` are `null` when that system could not be asked:
 * the referral is then 'pending' unless an earlier rule already rejected it.
 */
export function decideAdmission(
  referral: Referral,
  all: Referral[],
  isTalent: boolean | null,
  echoProcesses: EchoProcess[] | null,
): Admission {
  if (isTalent === null) return { status: "pending" };
  if (isTalent) return { status: "rejected", reason: rejectionReasons.workedAtTaller };
  if (livesOutsideLatinAmerica(referral)) return { status: "rejected", reason: rejectionReasons.outsideLatinAmerica };
  if (referredByAnother(referral, all)) return { status: "rejected", reason: rejectionReasons.referredByAnother };
  if (echoProcesses === null) return { status: "pending" };
  if (inCandidateDatabase(referral, echoProcesses)) return { status: "rejected", reason: rejectionReasons.inCandidateDatabase };
  return { status: "accepted" };
}

/**
 * The admission of each shown referral, by sheet row. `all` is every row of the sheet (for
 * rule 3). Never throws; Taller PSA and Echo are asked on the server and only the result is returned.
 */
export async function getAdmissions(
  referrals: Referral[],
  all: Referral[],
  getPsa: () => PsaClient = getPsaClient,
  getEcho: () => EchoClient = getEchoClient,
): Promise<Map<number, Admission>> {
  const [talents, processes] = await Promise.all([getTalentChecks(referrals, getPsa), getEchoProcesses(referrals, getEcho)]);
  return new Map(
    referrals.map((r) => [r.row, decideAdmission(r, all, talents.get(r.row) ?? null, processes.get(r.row) ?? null)]),
  );
}
