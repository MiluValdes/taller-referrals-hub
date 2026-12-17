import { Suspense, type ReactNode } from "react";
import { admissionLabels } from "@/config/admission";
import { echoRolesInline, echoRoleTexts, stageLabels } from "@/config/echo";
import { matchLabels, suggestionTexts, type MatchScore } from "@/config/suggestion";
import { columnHeaders, tableColumns, type ColumnKey } from "@/config/table";
import { activeFirst, isActiveProcess } from "@/lib/active-process";
import type { Admission } from "@/lib/admission";
import { avatar } from "@/lib/avatar";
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
  if (!url) return <span className="text-xl font-semibold text-neutral-900">{referral.candidateName}</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded text-xl font-semibold text-neutral-900 underline decoration-neutral-300 underline-offset-4 hover:decoration-neutral-900"
    >
      {referral.candidateName}
    </a>
  );
}

/** An initials avatar, then the name with the submitted date and the country on their own lines in small grey text. */
function CandidateCell({ referral }: { referral: Referral }) {
  const { initials, tint } = avatar(referral.candidateName);
  return (
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className={`flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${tint}`}>
        {initials}
      </span>
      <div className="min-w-0 text-xs leading-5 text-neutral-500">
        <CandidateName referral={referral} />
        <span className="mt-0.5 block whitespace-nowrap">{dateFormat.format(new Date(referral.submittedAt))}</span>
        {referral.country && <span className="block">{referral.country}</span>}
      </div>
    </div>
  );
}

function Stars({ score, muted = false }: { score: MatchScore; muted?: boolean }) {
  return (
    <span aria-hidden="true" className={`text-base leading-none tracking-tight ${muted ? "text-neutral-500" : "text-brand-gold"}`}>
      {"★".repeat(score)}
      <span className={muted ? "text-neutral-300" : "text-neutral-500"}>{"★".repeat(5 - score)}</span>
    </span>
  );
}

const tagStyles = {
  onHold: "bg-amber-100 text-amber-800",
  bestMatch: "bg-brand-red text-white",
  roleClosed: "bg-neutral-200 text-neutral-600",
  open: "bg-sky-100 text-sky-800",
  active: "bg-brand-red text-white uppercase tracking-wide",
};

/** One pill size everywhere: tags, the Active marker and the admission badge. */
const pill = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs leading-5 font-semibold whitespace-nowrap";

function Tag({ style, children }: { style: keyof typeof tagStyles; children: ReactNode }) {
  return (
    <span className={`${pill} ${tagStyles[style]}`}>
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
    <span className="inline-flex items-center gap-1.5 leading-5 whitespace-nowrap">
      <Stars score={match.score} muted={muted} /> {`${match.score} – ${matchLabels[match.score]}`}
      {showSource && <span className="text-neutral-500">· {suggestionTexts.source[match.source]}</span>}
    </span>
  );
  if (match.source === "echo") return label;
  return (
    <details>
      <summary title={match.reason} className="cursor-pointer list-none rounded [&::-webkit-details-marker]:hidden">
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
 * Filled/Closed show 'Role closed' and read as no longer active. An active process (lib/active-process.ts) is a white
 * card with a red left border and an 'Active' pill; the others stay soft grey.
 */
function EchoRoleItem({ entry, matches, showSource }: { entry: EchoRoleEntry; matches: Promise<Matches> | undefined; showSource: boolean }) {
  const closed = entry.positionStatus === "filled" || entry.positionStatus === "closed";
  const active = isActiveProcess(entry);
  return (
    <li
      className={`relative rounded-2xl p-4 ${
        active ? "border-l-[3px] border-brand-red bg-white shadow-sm ring-1 ring-neutral-200" : "bg-neutral-100"
      } ${closed ? "text-neutral-500" : ""}`}
    >
      {active && (
        <span className="absolute top-3 right-3">
          <Tag style="active">{echoRoleTexts.active}</Tag>
        </span>
      )}
      <span className={`block font-semibold ${active ? "pr-18" : ""}`}>{entry.role}</span>
      <span className={`block ${closed ? "" : "text-neutral-600"}`}>{entry.stage}</span>
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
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
      <ul className="space-y-3">
        {entries.map((entry, i) => (
          <EchoRoleItem key={i} entry={entry} matches={matches} showSource={showSource} />
        ))}
      </ul>
    );
    // Active first, so they are always in the part shown before '+N more'.
    const sorted = activeFirst(roles.entries);
    const rest = sorted.slice(echoRolesInline);
    return (
      <div className="space-y-3 md:min-w-64">
        {list(sorted.slice(0, echoRolesInline))}
        {rest.length > 0 && (
          <details className="group">
            <summary className="cursor-pointer list-none rounded text-xs font-medium text-brand-red-dark group-open:hidden [&::-webkit-details-marker]:hidden">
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
  accepted: "bg-[#e3f6ea] text-[#167a45]",
  rejected: "bg-red-100 text-red-800",
  pending: "bg-neutral-200 text-neutral-700",
};

function AdmissionBadge({ admission }: { admission: Admission | undefined }) {
  const status = admission?.status ?? "pending";
  return (
    <span className={`${pill} ${badgeStyles[status]}`}>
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
    <div className="space-y-1.5 md:min-w-44">
      <span className="block font-medium">{role}</span>
      <span className="block text-xs">
        <MatchView match={match} showSource={showSource} />
      </span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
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
  /** Staggered entrance (globals.css), capped so long lists don't wait. */
  const entranceDelay = (i: number) => ({ animationDelay: `${Math.min(i, 12) * 40}ms` });

  return (
    <>
      {/* Mobile: cards */}
      <ul className="space-y-4 md:hidden">
        {referrals.map((r, i) => (
          <li key={r.row} className="entrance rounded-card bg-white p-5 text-neutral-900 shadow-card" style={entranceDelay(i)}>
            <CandidateCell referral={r} />
            <dl className="mt-4 space-y-3 text-sm">
              {shown.map((k) => (
                <div key={k}>
                  <dt className="text-xs font-medium tracking-wide text-neutral-600 uppercase">{columnHeaders[k]}</dt>
                  <dd className="mt-1 text-neutral-800">{cells[k](r)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      {/* Desktop: table; if it overflows, Candidate stays put and the right edge fades (globals.css) */}
      <div className="hidden rounded-card bg-white p-4 text-neutral-900 shadow-card md:block lg:p-6">
        <div className="table-scroll-fade relative overflow-hidden rounded-2xl">
          <div className="table-scroll overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-card-header text-xs tracking-wide text-neutral-600 uppercase">
                <tr>
                  <th className="sticky left-0 z-10 bg-card-header px-4 py-3 font-semibold">{columnHeaders.candidate}</th>
                  {shown.map((k) => (
                    <th key={k} className="px-4 py-3 font-semibold">
                      {columnHeaders[k]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-neutral-400/60">
                {referrals.map((r, i) => (
                  <tr key={r.row} className="entrance bg-white even:bg-neutral-50 hover:bg-row-hover" style={entranceDelay(i)}>
                    <td className="sticky left-0 z-10 bg-inherit px-4 py-6 align-top">
                      <CandidateCell referral={r} />
                    </td>
                    {shown.map((k) => (
                      <td key={k} className="px-4 py-6 align-top text-neutral-800">
                        {cells[k](r)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
