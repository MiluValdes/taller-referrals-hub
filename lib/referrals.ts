import { positionNotSpecified, referralColumns } from "@/config/sheet";
import { normalizeEmail } from "@/lib/access";

/** One form submission. Server-side record: only rendered fields ever reach the browser. */
export type Referral = {
  /** Sheet row number (1-based, header is row 1). */
  row: number;
  /** ISO date-time of the form submission (sheet-local time, expressed as UTC). */
  submittedAt: string;
  candidateName: string;
  candidateEmail: string;
  position: string;
  country: string;
  linkedin: string;
  cv: string;
  primarySkill: string;
  referrerName: string;
  referrerEmail: string;
};

type Field = keyof typeof referralColumns;
export type SheetCell = string | number | boolean | null | undefined;

const normalizeHeader = (text: SheetCell) =>
  String(text ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/** Google Sheets date serial (days since 1899-12-30) to ISO string. */
const serialToIso = (serial: number) => new Date(Math.round((serial - 25569) * 86_400_000)).toISOString();

/**
 * Turns the sheet's raw values (header row first) into referrals, newest first.
 * Only the configured columns are read; throws when one of their headers is missing.
 */
export function parseReferralSheet(values: SheetCell[][]): Referral[] {
  const headers = (values[0] ?? []).map(normalizeHeader);
  const index = {} as Record<Field, number>;
  const missing: string[] = [];
  for (const [field, header] of Object.entries(referralColumns) as [Field, string][]) {
    index[field] = headers.indexOf(normalizeHeader(header));
    if (index[field] === -1) missing.push(header);
  }
  if (missing.length) {
    throw new Error(`Referral sheet is missing required column(s): ${missing.map((h) => `"${h}"`).join(", ")}`);
  }

  const referrals: Referral[] = [];
  values.slice(1).forEach((cells, i) => {
    const timestamp = cells[index.timestamp];
    if (typeof timestamp !== "number") return; // blank row
    const text = (field: Field) => String(cells[index[field]] ?? "").trim();
    referrals.push({
      row: i + 2,
      submittedAt: serialToIso(timestamp),
      candidateName: text("candidateName"),
      candidateEmail: text("candidateEmail"),
      position: text("position"),
      country: text("country"),
      linkedin: text("linkedin"),
      cv: text("cv"),
      primarySkill: text("primarySkill"),
      referrerName: text("referrerName"),
      referrerEmail: text("referrerEmail"),
    });
  });
  return referrals.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

/**
 * The referrals a user may see. Referrers get only their own rows (any `referrer` filter is
 * ignored); admins get every row, or one referrer's rows when `referrer` is given.
 */
export function scopeReferrals(
  all: Referral[],
  user: { email: string; isAdmin: boolean },
  referrer?: string,
): Referral[] {
  const email = user.isAdmin ? referrer : user.email;
  if (!email) return all;
  const wanted = normalizeEmail(email);
  return all.filter((r) => normalizeEmail(r.referrerEmail) === wanted);
}

/** Distinct referrers (for the admin filter), sorted by name. */
export function listReferrers(all: Referral[]): { email: string; name: string }[] {
  const byEmail = new Map<string, { email: string; name: string }>();
  for (const r of all) {
    const email = normalizeEmail(r.referrerEmail);
    if (email && !byEmail.has(email)) byEmail.set(email, { email, name: r.referrerName || email });
  }
  return [...byEmail.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** What the 'Referred for' column shows: the position chosen in the form, or 'Not specified'. */
export const referredFor = (r: Referral) => r.position.trim() || positionNotSpecified;
