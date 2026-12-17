/** The reasons a referral is not accepted, in the order the rules are checked. */
export const rejectionReasons = {
  workedAtTaller: "Already worked at Taller",
  outsideLatinAmerica: "Lives outside Latin America",
  referredByAnother: "Already referred by another Taller talent",
  inCandidateDatabase: "Already in Taller's candidate database",
} as const;

/** What the 'Admission to the Program' column shows. */
export const admissionLabels = {
  accepted: "Accepted",
  rejected: "Not accepted",
  pending: "Pending check",
} as const;

/**
 * Echo sources (who brought the candidate in) that make an earlier process reject a referral
 * (rule 4). Compared case- and accent-insensitively. Never add 'Taller Referral': earlier
 * referral processes do not reject.
 */
export const tallerSources = ["Taller Recruitment"];

/** At most this many Taller PSA lookups run at the same time while a page loads. */
export const psaConcurrency = 5;
