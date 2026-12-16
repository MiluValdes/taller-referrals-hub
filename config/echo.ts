/** How long an Echo answer is reused before Echo is asked again (seconds). */
export const echoCacheSeconds = 120;

/** At most this many Echo lookups run at the same time while a page loads. */
export const echoConcurrency = 5;

/** What the 'Current stage' column shows when there is no Echo stage to show. */
export const stageLabels = {
  notInEcho: "Received – pending review",
  unavailable: "Stage unavailable",
} as const;
