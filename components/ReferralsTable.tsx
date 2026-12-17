import { Suspense, type ReactNode } from "react";
import { admissionLabels } from "@/config/admission";
import { echoRolesInline, echoRoleTexts, stageLabels } from "@/config/echo";
import { matchLabels, suggestionTexts, type MatchScore } from "@/config/suggestion";
import type { Admission } from "@/lib/admission";
import type { EchoRoleEntry, EchoRoles } from "@/lib/echo-stage";
import { referredFor, type Referral } from "@/lib/referrals";
import type { Suggestion } from "@/lib/suggestion";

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
  roleClosed: "bg-neutral-200 text-neutral-700 ring-neutral-500/50",
};

function Tag({ style, children }: { style: keyof typeof tagStyles; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 font-medium whitespace-nowrap ring-1 ring-inset ${tagStyles[style]}`}>
      {children}
    </span>
  );
}

/** One role pipeline, stacked: role, exact Echo stage, position status, Echo's match. Filled/Closed read as no longer active. */
function EchoRoleItem({ entry }: { entry: EchoRoleEntry }) {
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
      <span className="mt-1 block text-xs whitespace-nowrap">
        {entry.echoRating ? (
          <>
            <Stars score={entry.echoRating} muted={closed} /> {`${entry.echoRating} – ${matchLabels[entry.echoRating]}`}
          </>
        ) : (
          <span className="text-neutral-500">{echoRoleTexts.noRating}</span>
        )}
      </span>
    </li>
  );
}

/** Every Echo role pipeline; past the first few, a '+N more' that opens in place without client JavaScript. */
function EchoRolesCell({ roles }: { roles: EchoRoles | undefined }) {
  if (roles?.status === "inEcho") {
    const list = (entries: EchoRoleEntry[]) => (
      <ul className="space-y-3">
        {entries.map((entry, i) => (
          <EchoRoleItem key={i} entry={entry} />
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

/** Stars with the scale label as accessible text; the reason shows on hover (title) and on tap or click (details). */
function MatchStars({ score, reason }: { score: MatchScore; reason: string }) {
  return (
    <details>
      <summary title={reason} className="cursor-pointer list-none whitespace-nowrap [&::-webkit-details-marker]:hidden">
        <Stars score={score} />
        <span className="sr-only">{`${score} out of 5, ${matchLabels[score]}`}</span>
      </summary>
      <p className="mt-1 max-w-xs text-xs text-neutral-600">{reason}</p>
    </details>
  );
}

async function SuggestionCell({ suggestion, part }: { suggestion: Promise<Suggestion>; part: "role" | "match" }) {
  const s = await suggestion;
  if (s.status !== "suggested") {
    return <span className="text-neutral-500">{part === "role" ? suggestionTexts.notAvailable : suggestionTexts.none}</span>;
  }
  return part === "role" ? s.role : <MatchStars score={s.score} reason={s.reason} />;
}

/** Streams in once the row's suggestion is ready; '—' for referrals that get none (not Accepted). */
function Suggested({ suggestion, part }: { suggestion: Promise<Suggestion> | undefined; part: "role" | "match" }) {
  if (!suggestion) return <span className="text-neutral-500">{suggestionTexts.none}</span>;
  return (
    <Suspense fallback={<span className="animate-pulse text-neutral-400">…</span>}>
      <SuggestionCell suggestion={suggestion} part={part} />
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
  suggestions,
  showReferrer,
}: {
  referrals: Referral[];
  echoRoles: Map<number, EchoRoles>;
  admissions: Map<number, Admission>;
  suggestions: Map<number, Promise<Suggestion>>;
  showReferrer: boolean;
}) {
  const echoColumns: Column[] = [
    { header: "Referred for", cell: (r) => referredFor(r) },
    { header: "Echo roles", cell: (r) => <EchoRolesCell roles={echoRoles.get(r.row)} /> },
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
    { header: "Suggested role", cell: (r) => <Suggested suggestion={suggestions.get(r.row)} part="role" /> },
    { header: "Match", cell: (r) => <Suggested suggestion={suggestions.get(r.row)} part="match" /> },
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
