/** Claude model used when ANTHROPIC_MODEL is not set. */
export const defaultMatchModel = "claude-sonnet-5-5";

/** At most this many role suggestions are computed at the same time while a page loads. */
export const matchConcurrency = 3;

/** Echo's match scale, shown in the stars' accessible text. */
export const matchLabels = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very good",
  5: "Excellent",
} as const;

export type MatchScore = keyof typeof matchLabels;

/**
 * Echo role priorities, highest first (compared case-insensitively). When two roles fit equally
 * well, the higher-priority one wins; priorities not listed here come last.
 */
export const rolePriorities = ["Urgent", "High", "Medium", "Low"];

/** Texts of the 'Suggested role' and 'Match' columns. */
export const suggestionTexts = {
  none: "—",
  notAvailable: "Not available",
  cvUnreadable: "The CV could not be read.",
  threshold: "We usually move forward with candidates rated 3 or higher.",
} as const;
