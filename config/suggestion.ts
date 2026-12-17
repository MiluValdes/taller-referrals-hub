/** Claude model used when ANTHROPIC_MODEL is not set. */
export const defaultMatchModel = "claude-sonnet-5-5";

/** At most this many candidates are matched (one Claude call each) at the same time while a page loads. */
export const matchConcurrency = 3;

/** Echo's match scale, shown next to the stars. */
export const matchLabels = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very good",
  5: "Excellent",
} as const;

export type MatchScore = keyof typeof matchLabels;

/**
 * Echo role priorities, highest first (compared case-insensitively). When two open roles score the
 * same for Best fit, the higher-priority one wins; priorities not listed here come last.
 */
export const rolePriorities = ["Urgent", "High", "Medium", "Low"];

/** Texts of the computed matches in 'Echo roles' and of the 'Best fit' column. */
export const suggestionTexts = {
  none: "—",
  notAvailable: "Not available",
  cvUnreadable: "The CV could not be read.",
  bestMatch: "Best match",
  alreadyInProcess: "Already in this process",
  notApplied: "Not applied yet",
  noOpenRoles: "No open roles",
  /** Shown to admins only, next to each match. */
  source: { echo: "Echo", estimated: "Estimated" },
  threshold: "We usually move forward with candidates rated 3 or higher.",
} as const;
