import { normalizeEmail } from "@/lib/access";

export { normalizeEmail };

/** 'https://www.linkedin.com/in/Ana-P/?trk=x' → 'linkedin.com/in/ana-p'. */
export const normalizeLinkedin = (url: string) =>
  url
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");

/** ' José  Pérez ' → 'jose perez': lowercase, no accents, spaces collapsed and trimmed. */
export const normalizeName = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Who we are looking for: a referral's candidate, as typed in the form. */
export type CandidateIdentity = { email: string; linkedin: string; name: string };

/** Lookup order: email, then LinkedIn URL, then name. */
export const identityKeys = [
  ["email", normalizeEmail],
  ["linkedin", normalizeLinkedin],
  ["name", normalizeName],
] as const;

/**
 * The first candidate matching by email, else by LinkedIn URL, else by normalized name.
 * Blank identity fields never match.
 */
export function matchCandidate<T extends CandidateIdentity>(candidates: T[], identity: CandidateIdentity): T | null {
  for (const [key, normalize] of identityKeys) {
    const wanted = normalize(identity[key]);
    if (!wanted) continue;
    const found = candidates.find((c) => normalize(c[key]) === wanted);
    if (found) return found;
  }
  return null;
}
