import { Suspense, type ReactNode } from "react";
import { admissionLabels } from "@/config/admission";
import { stageLabels } from "@/config/echo";
import { matchLabels, suggestionTexts, type MatchScore } from "@/config/suggestion";
import type { Admission } from "@/lib/admission";
import type { CurrentStage } from "@/lib/echo-stage";
import type { Referral } from "@/lib/referrals";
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

function StageCell({ stage }: { stage: CurrentStage | undefined }) {
  if (stage?.status === "inEcho") {
    return (
      <span>
        <span className="font-medium">{stage.stage}</span>
        {stage.role && <span className="block text-xs text-neutral-500">{stage.role}</span>}
      </span>
    );
  }
  if (stage?.status === "notInEcho") return stageLabels.notInEcho;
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
        <span aria-hidden="true" className="text-amber-600">
          {"★".repeat(score)}
          <span className="text-neutral-500">{"★".repeat(5 - score)}</span>
        </span>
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
  { header: "Position", cell: (r) => r.position },
  { header: "Submitted", cell: (r) => dateFormat.format(new Date(r.submittedAt)) },
  { header: "Country", cell: (r) => r.country },
  { header: "Primary skill", cell: (r) => r.primarySkill },
];

/** Server component: only the cells rendered here reach the browser. */
export function ReferralsTable({
  referrals,
  stages,
  admissions,
  suggestions,
  showReferrer,
}: {
  referrals: Referral[];
  stages: Map<number, CurrentStage>;
  admissions: Map<number, Admission>;
  suggestions: Map<number, Promise<Suggestion>>;
  showReferrer: boolean;
}) {
  const stageColumn: Column = { header: "Current stage", cell: (r) => <StageCell stage={stages.get(r.row)} /> };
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
  const leading = showReferrer ? [referrerColumn, stageColumn] : [stageColumn];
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
                <td className="px-4 py-3">
                  <CandidateName referral={r} />
                </td>
                {shown.map((c) => (
                  <td key={c.header} className="px-4 py-3 text-neutral-800">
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
