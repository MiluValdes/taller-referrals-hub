/** Google Sheet the referral form writes to. Overridable with GOOGLE_SHEET_ID / GOOGLE_SHEET_TAB. */
export const defaultSheetId = "1YhFtYgnGnQjwZQHxCkEeMKrIyiGIFt97bQh8IaADo8k";
export const defaultSheetTab = "Control New Referrals (Form)";

/** How long a sheet read is reused before the sheet is read again (seconds). */
export const sheetCacheSeconds = 300;

/**
 * The only sheet columns the app reads, found by header text (case, spaces and curly
 * apostrophes ignored). Every other column — Applicable?, Why they are not applicable?,
 * Notas, counters… — is never read.
 */
export const referralColumns = {
  candidateName: "Your Referral's Full Name",
  position: "Position you're referring your friend / colleague for",
  timestamp: "Timestamp",
  referrerName: "Your Full Name",
  referrerEmail: "Email Address",
  candidateEmail: "Your Referral's E-mail",
  country: "Your Referral's Current Country of Residence",
  linkedin: "Your Referral's LinkedIn Profile",
  cv: "Your Referral's CV in English",
  primarySkill: "What is your primary skill?",
} as const;

/** What the 'Referred for' column shows when the referrer left the position blank. */
export const positionNotSpecified = "Not specified";
