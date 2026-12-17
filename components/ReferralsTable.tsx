import { Suspense, type ReactNode } from "react";
import { admissionLabels } from "@/config/admission";
import { echoRolesInline, echoRoleTexts, stageLabels } from "@/config/echo";
import { matchLabels, suggestionTexts, type MatchScore } from "@/config/suggestion";
import { columnHeaders, tableColumns, type ColumnKey } from "@/config/table";
import type { Admission } from "@/lib/admission";
import type { EchoRoleEntry, EchoRoles } from "@/lib/echo-stage";
import { referredFor, type Referral } from "@/lib/referrals";
import type { Matches, RoleMatch } from "@/lib/suggestion";

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

/** Only http(s) links; LinkedIn URLs typed without a scheme get https://. */
function linkedinUrl(value: string): string | null {
  if (/^https?:\/\//i.test(value)) return value;
  if (/^(www\.)?linkedin\.com\//i.test(value)) return `https://${value}`;
  return null;
}

function CandidateName({ referral }: { referral: Referral }) {
  const url = linkedinUrl(referral.linkedin);
  if (!url) return <span className="font-medium">{referral.candidateName}</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-red-dark hover:underline">
      {referral.candidateName}
    </a>
  );
}

/** The name, with the submitted date and country under it in small grey text. */
function CandidateCell({ referral }: { referral: Referral }) {
  return (
    <>
      <CandidateName referral={referral} />
      <span className="mt-0.5 block text-xs whitespace-nowrap text-neutral-500">
        {[dateFormat.format(new Date(referral.submittedAt)), referral.country].filter(Boolean).join(" · ")}
      </span>
    </>
  );
}

function Stars({ score, muted = false }: { score: MatchScore; muted?: boolean }) {
  return (
    <span aria-hidden="true" className={muted ? "text-neutral-500" : "text-amber-600"}>
      {"★".repeat(score)}
      <span className={muted ? "text-neutral-300" : "text-neutral-500"}>{"★".repeat(5 - score)}</span>
    </span>
  );
}

const tagStyles = {
  onHold: "bg-amber-100 text-amber-800 ring-amber-600/50",
  bestMatch: "bg-emerald-100 text-emerald-800 ring-emerald-600/50",
  roleClosed: "bg-neutral-200 text-neutral-700 ring-neutral-500/50",
  open: "bg-white text-neutral-700 ring-neutral-300",
};

function Tag({ style, children }: { style: keyof typeof tagStyles; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 font-medium whitespace-nowrap ring-1 ring-inset ${tagStyles[style]}`}>
      {children}
    </span>
  );
}

const pending = <span className="animate-pulse text-neutral-400">…</span>;
const dash = <span className="text-neutral-500">{suggestionTexts.none}</span>;
const notAvailable = <span className="text-neutral-500">{suggestionTexts.notAvailable}</span>;

/**
 * Stars with Echo's label; a computed match also shows its reason on hover (title) and on tap or
 * click (details). Admins see whether the score is Echo's or estimated.
 */
function MatchView({ match, muted = false, showSource }: { match: RoleMatch; muted?: boolean; showSource: boolean }) {
  const label = (
    <>
      <Stars score={match.score} muted={muted} /> {`${match.score} – ${matchLabels[match.score]}`}
      {showSource && <span className="ml-1 text-neutral-500">· {suggestionTexts.source[match.source]}</span>}
    </>
  );
  if (match.source === "echo") return <span className="whitespace-nowrap">{label}</span>;
  return (
    <details>
      <summary title={match.reason} className="cursor-pointer list-none whitespace-nowrap [&::-webkit-details-marker]:hidden">
        {label}
      </summary>
      <p className="mt-1 max-w-xs text-xs whitespace-normal text-neutral-600">{match.reason}</p>
    </details>
  );
}

async function EstimatedMatch({ matches, roleId, muted, showSource }: { matches: Promise<Matches>; roleId: string; muted: boolean; showSource: boolean }) {
  const m = await matches;
  const match = m.status === "matched" ? m.estimated[roleId] : undefined;
  return match ? <MatchView match={match} muted={muted} showSource={showSource} /> : notAvailable;
}

/**
 * One role pipeline as its own card: role, exact Echo stage, then the position-status pill and the match on one line.
 * Filled/Closed show 'Role closed' and read as no longer active.
 */
function EchoRoleItem({ entry, matches, showSource }: { entry: EchoRoleEntry; matches: Promise<Matches> | undefined; showSource: boolean }) {
  const closed = entry.positionStatus === "filled" || entry.positionStatus === "closed";
  return (
    <li className={`rounded-lg bg-neutral-100 p-3 ring-1 ring-neutral-200 ring-inset ${closed ? "text-neutral-500" : ""}`}>
      <span className="block font-semibold">{entry.role}</span>
      <span className="block">{entry.stage}</span>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {closed ? (
          <Tag style="roleClosed">{echoRoleTexts.roleClosed}</Tag>
        ) : (
          <Tag style={entry.positionStatus === "on_hold" ? "onHold" : "open"}>{echoRoleTexts.positionStatus[entry.positionStatus]}</Tag>
        )}
        {entry.echoRating ? (
          <MatchView match={{ source: "echo", score: entry.echoRating }} muted={closed} showSource={showSource} />
        ) : matches ? (
          <Suspense fallback={pending}>
            <EstimatedMatch matches={matches} roleId={entry.roleId} muted={closed} showSource={showSource} />
          </Suspense>
        ) : (
          <span className="text-neutral-500">{echoRoleTexts.noRating}</span>
        )}
      </div>
    </li>
  );
}

/**
 * Every Echo role pipeline; past the first few, a '+N more' that opens in place without client JavaScript.
 * Computed matches stream in for Accepted referrals (`matches`); the others show '—' where Echo has no rating.
 */
function EchoRolesCell({ roles, matches, showSource }: { roles: EchoRoles | undefined; matches: Promise<Matches> | undefined; showSource: boolean }) {
  if (roles?.status === "inEcho") {
    const list = (entries: EchoRoleEntry[]) => (
      <ul className="space-y-2.5">
        {entries.map((entry, i) => (
          <EchoRoleItem key={i} entry={entry} matches={matches} showSource={showSource} />
        ))}
      </ul>
    );
    const rest = roles.entries.slice(echoRolesInline);
    return (
      <div className="space-y-2.5 md:min-w-60">
        {list(roles.entries.slice(0, echoRolesInline))}
        {rest.length > 0 && (
          <details className="group">
            <summary className="cursor-pointer list-none text-xs font-medium text-brand-red-dark group-open:hidden [&::-webkit-details-marker]:hidden">
              {echoRoleTexts.more(rest.length)}
            </summary>
            {list(rest)}
          </details>
        )}
      </div>
    );
  }
  if (roles?.status === "notInEcho") return stageLabels.notInEcho;
  return <span className="text-neutral-500">{stageLabels.unavailable}</span>;
}

const badgeStyles: Record<Admission["status"], string> = {
  accepted: "bg-emerald-100 text-emerald-800 ring-emerald-600/50",
  rejected: "bg-rose-100 text-rose-800 ring-rose-600/50",
  pending: "bg-neutral-200 text-neutral-700 ring-neutral-500/50",
};

function AdmissionBadge({ admission }: { admission: Admission | undefined }) {
  const status = admission?.status ?? "pending";
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${badgeStyles[status]}`}>
      {admissionLabels[status]}
    </span>
  );
}

async function BestFitCell({ matches, showSource }: { matches: Promise<Matches>; showSource: boolean }) {
  const m = await matches;
  if (m.status !== "matched") return notAvailable;
  if (!m.bestFit) return <span className="text-neutral-500">{suggestionTexts.noOpenRoles}</span>;
  const { role, match, applied } = m.bestFit;
  return (
    <div className="space-y-1 md:min-w-44">
      <span className="block font-medium">{role}</span>
      <span className="block text-xs">
        <MatchView match={match} showSource={showSource} />
      </span>
      <span className="flex flex-wrap items-center gap-1 text-xs">
        <Tag style="bestMatch">{suggestionTexts.bestMatch}</Tag>
        <span className="text-neutral-600">{applied ? suggestionTexts.alreadyInProcess : suggestionTexts.notApplied}</span>
      </span>
    </div>
  );
}

/** Streams in once the row's matches are ready; '—' for referrals that get none (not Accepted). */
function BestFit({ matches, showSource }: { matches: Promise<Matches> | undefined; showSource: boolean }) {
  if (!matches) return dash;
  return (
    <Suspense fallback={pending}>
      <BestFitCell matches={matches} showSource={showSource} />
    </Suspense>
  );
}
/** Server component: only the cells rendered here reach the browser. */
export function ReferralsTable({
  referrals,
  echoRoles,
  admissions,
  matches,
  showReferrer,
}: {
  referrals: Referral[];
  echoRoles: Map<number, EchoRoles>;
  admissions: Map<number, Admission>;
  matches: Map<number, Promise<Matches>>;
  showReferrer: boolean;
}) {
  /** The cell of each column after Candidate; headers and order live in config/table.ts. */
  const cells: Record<ColumnKey, (r: Referral) => ReactNode> = {
    referrer: (r) => r.referrerName || r.referrerEmail,
    referredFor: (r) => referredFor(r),
    processes: (r) => <EchoRolesCell roles={echoRoles.get(r.row)} matches={matches.get(r.row)} showSource={showReferrer} />,
    bestFit: (r) => <BestFit matches={matches.get(r.row)} showSource={showReferrer} />,
    admission: (r) => <AdmissionBadge admission={admissions.get(r.row)} />,
    reason: (r) => {
      const admission = admissions.get(r.row);
      return admission?.status === "rejected" ? <span className="block max-w-40 text-xs text-neutral-600">{admission.reason}</span> : "";
    },
  };
  const shown = tableColumns(showReferrer);

  return (
    <>
      {/* Mobile: cards */}
      <ul className="space-y-3 md:hidden">
        {referrals.map((r) => (
          <li key={r.row} className="rounded-xl bg-white p-4 text-neutral-900">
            <CandidateCell referral={r} />
            <dl className="mt-3 space-y-2 text-sm">
              {shown.map((k) => (
                <div key={k}>
                  <dt className="text-xs text-neutral-500">{columnHeaders[k]}</dt>
                  <dd className="mt-0.5 text-neutral-800">{cells[k](r)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      {/* Desktop: table; if it overflows, Candidate stays put and the right edge fades (globals.css) */}
      <div className="table-scroll-fade relative hidden overflow-hidden rounded-xl bg-white text-neutral-900 md:block">
        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b-2 border-neutral-300 bg-neutral-100 text-neutral-600">
              <tr>
                <th className="sticky left-0 z-10 bg-neutral-100 px-3 py-3 font-medium">{columnHeaders.candidate}</th>
                {shown.map((k) => (
                  <th key={k} className="px-3 py-3 font-medium">
                    {columnHeaders[k]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-neutral-300">
              {referrals.map((r) => (
                <tr key={r.row} className="bg-white even:bg-neutral-50 hover:bg-red-50">
                  <td className="sticky left-0 z-10 bg-inherit px-3 py-4 align-top">
                    <CandidateCell referral={r} />
                  </td>
                  {shown.map((k) => (
                    <td key={k} className="px-3 py-4 align-top text-neutral-800">
                      {cells[k](r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
