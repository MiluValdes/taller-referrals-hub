/** How long an Echo answer is reused before Echo is asked again (seconds). */
export const echoCacheSeconds = 120;

/** At most this many Echo lookups run at the same time while a page loads. */
export const echoConcurrency = 5;

/** What the 'Selection Processes' column shows when there are no Echo roles to show. */
export const stageLabels = {
  notInEcho: "Received – pending review",
  unavailable: "Stage unavailable",
} as const;

/** Echo roles shown in the cell before the rest fold under '+N more'. */
export const echoRolesInline = 3;

/** Texts of the 'Selection Processes' column. */
export const echoRoleTexts = {
  positionStatus: { open: "Open", on_hold: "On hold", filled: "Filled", closed: "Closed" },
  roleClosed: "Role closed",
  noRating: "—",
  more: (count: number) => `+${count} more`,
  active: "Active",
} as const;

/**
 * Echo stages that end a process (matched case-insensitively, as whole names). A process on an Open or On hold
 * position at any other stage is shown as active in 'Selection Processes'.
 */
export const finalStages = ["Hired", "Rejected", "Rejected by Client", "Not selected", "Withdrew", "Undesirable Behavior"];
