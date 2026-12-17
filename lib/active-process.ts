import { finalStages } from "@/config/echo";
import type { EchoRoleEntry } from "@/lib/echo-stage";

const final = new Set(finalStages.map((s) => s.trim().toLowerCase()));

/** Active: the position is Open or On hold and the candidate's stage is not a final one (`finalStages`). */
export function isActiveProcess(entry: Pick<EchoRoleEntry, "stage" | "positionStatus">): boolean {
  const live = entry.positionStatus === "open" || entry.positionStatus === "on_hold";
  return live && !final.has(entry.stage.trim().toLowerCase());
}

/** Active processes first; otherwise the existing order is kept. */
export function activeFirst<T extends Pick<EchoRoleEntry, "stage" | "positionStatus">>(entries: T[]): T[] {
  return [...entries.filter(isActiveProcess), ...entries.filter((e) => !isActiveProcess(e))];
}
