import { Suspense, type ReactNode } from "react";
import { admissionLabels } from "@/config/admission";
import { echoRolesInline, echoRoleTexts, stageLabels } from "@/config/echo";
import { matchLabels, suggestionTexts, type MatchScore } from "@/config/suggestion";
import type { Admission } from "@/lib/admission";
import type { EchoRoleEntry, EchoRoles } from "@/lib/echo-stage";
import { referredFor, type Referral } from "@/lib/referrals";
import type { Matches, RoleMatch } from "@/lib/suggestion";

type Column = { header: string; cell: (r: Referral) => ReactNode };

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

/** One role pipeline, stacked: role, exact Echo stage, position status, match. Filled/Closed read as no longer active. */
function EchoRoleItem({ entry, matches, showSource }: { entry: EchoRoleEntry; matches: Promise<Matches> | undefined; showSource: boolean }) {
  const closed = entry.positionStatus === "filled" || entry.positionStatus === "closed";
  const status = echoRoleTexts.positionStatus[entry.positionStatus];
  return (
    <li className={closed ? "text-neutral-500" : undefined}>
      <span className="block font-medium">{entry.role}</span>
      <span className="block">{entry.stage}</span>
      <span className="mt-1 flex flex-wrap items-center gap-1 text-xs">
        {entry.positionStatus === "on_hold" ? <Tag style="onHold">{status}</Tag> : <span>{status}</span>}
        {closed && <Tag style="roleClosed">{echoRoleTexts.roleClosed}</Tag>}
      </span>
      <span className="mt-1 block text-xs">
        {entry.echoRating ? (
          <MatchView match={{ source: "echo", score: entry.echoRating }} muted={closed} showSource={showSource} />
        ) : matches ? (
          <Suspense fallback={pending}>
            <EstimatedMatch matches={matches} roleId={entry.roleId} muted={closed} showSource={showSource} />
          </Suspense>
        ) : (
          <span className="text-neutral-500">{echoRoleTexts.noRating}</span>
        )}
      </span>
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
    const rest = roles.entries.slice(echoRolesInline);
    return (
      <div className="space-y-3 md:min-w-52">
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

const referrerColumn: Column = {
  header: "Referrer",
  cell: (r) => r.referrerName || r.referrerEmail,
};

/** Columns after the candidate name. Add new columns here. */
const columns: Column[] = [
  { header: "Submitted", cell: (r) => dateFormat.format(new Date(r.submittedAt)) },
  { header: "Country", cell: (r) => r.country },
];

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
  const echoColumns: Column[] = [
    { header: "Referred for", cell: (r) => referredFor(r) },
    {
      header: "Echo roles",
      cell: (r) => <EchoRolesCell roles={echoRoles.get(r.row)} matches={matches.get(r.row)} showSource={showReferrer} />,
    },
    { header: "Best fit", cell: (r) => <BestFit matches={matches.get(r.row)} showSource={showReferrer} /> },
  ];
  const admissionColumns: Column[] = [
    { header: "Admission", cell: (r) => <AdmissionBadge admission={admissions.get(r.row)} /> },
    {
      header: "Reason",
      cell: (r) => {
        const admission = admissions.get(r.row);
        return admission?.status === "rejected" ? admission.reason : "";
      },
    },
  ];
  const leading = showReferrer ? [referrerColumn, ...echoColumns] : echoColumns;
  const shown = [...leading, ...admissionColumns, ...columns];

  return (
    <>
      {/* Mobile: cards */}
      <ul className="space-y-3 md:hidden">
        {referrals.map((r) => (
          <li key={r.row} className="rounded-xl bg-white p-4 text-neutral-900">
            <CandidateName referral={r} />
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              {shown.map((c) => (
                <div key={c.header} className="contents">
                  <dt className="text-neutral-500">{c.header}</dt>
                  <dd className="text-neutral-800">{c.cell(r)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      {/* Desktop: table */}
      <div className="hidden overflow-x-auto rounded-xl bg-white text-neutral-900 md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-100 text-neutral-600">
            <tr>
              <th className="px-4 py-3 font-medium">Candidate</th>
              {shown.map((c) => (
                <th key={c.header} className="px-4 py-3 font-medium">
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {referrals.map((r) => (
              <tr key={r.row}>
                <td className="px-4 py-3 align-top">
                  <CandidateName referral={r} />
                </td>
                {shown.map((c) => (
                  <td key={c.header} className="px-4 py-3 align-top text-neutral-800">
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
