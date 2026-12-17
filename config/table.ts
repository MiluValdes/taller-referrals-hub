/** Header texts of the referrals table (desktop headers and mobile card labels). */
export const columnHeaders = {
  candidate: "Candidate",
  referrer: "Referrer",
  referredFor: "Referred for",
  processes: "Selection Processes",
  bestFit: "Best fit",
  admission: "Admission to the Program",
  reason: "Reason",
} as const;

/** A column after Candidate (Candidate is rendered on its own, with Submitted · Country under the name). */
export type ColumnKey = Exclude<keyof typeof columnHeaders, "candidate">;

/** Columns after Candidate, in order; Referrer only for admins. */
export function tableColumns(showReferrer: boolean): ColumnKey[] {
  const columns: ColumnKey[] = ["referredFor", "processes", "bestFit", "admission", "reason"];
  return showReferrer ? ["referrer", ...columns] : columns;
}
