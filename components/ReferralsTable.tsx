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
    <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-indigo-700 hover:underline">
      {referral.candidateName}
    </a>
  );
}

function StageCell({ stage }: { stage: CurrentStage | undefined }) {
  if (stage?.status === "inEcho") {
    return (
      <span>
        <span className="font-medium">{stage.stage}</span>
        {stage.role && <span className="block text-xs text-slate-500">{stage.role}</span>}
      </span>
    );
  }
  if (stage?.status === "notInEcho") return stageLabels.notInEcho;
  return <span className="text-slate-500">{stageLabels.unavailable}</span>;
}

const badgeStyles: Record<Admission["status"], string> = {
  accepted: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  rejected: "bg-rose-50 text-rose-700 ring-rose-600/20",
  pending: "bg-slate-100 text-slate-600 ring-slate-500/20",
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
        <span aria-hidden="true" className="text-amber-500">
          {"★".repeat(score)}
          <span className="text-slate-300">{"★".repeat(5 - score)}</span>
        </span>
        <span className="sr-only">{`${score} out of 5, ${matchLabels[score]}`}</span>
      </summary>
      <p className="mt-1 max-w-xs text-xs text-slate-600">{reason}</p>
    </details>
  );
}

async function SuggestionCell({ suggestion, part }: { suggestion: Promise<Suggestion>; part: "role" | "match" }) {
  const s = await suggestion;
  if (s.status !== "suggested") {
    return <span className="text-slate-500">{part === "role" ? suggestionTexts.notAvailable : suggestionTexts.none}</span>;
  }
  return part === "role" ? s.role : <MatchStars score={s.score} reason={s.reason} />;
}

/** Streams in once the row's suggestion is ready; '—' for referrals that get none (not Accepted). */
function Suggested({ suggestion, part }: { suggestion: Promise<Suggestion> | undefined; part: "role" | "match" }) {
  if (!suggestion) return <span className="text-slate-500">{suggestionTexts.none}</span>;
  return (
    <Suspense fallback={<span className="animate-pulse text-slate-400">…</span>}>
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
          <li key={r.row} className="rounded-xl border border-slate-200 bg-white p-4">
            <CandidateName referral={r} />
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              {shown.map((c) => (
                <div key={c.header} className="contents">
                  <dt className="text-slate-500">{c.header}</dt>
                  <dd className="text-slate-800">{c.cell(r)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      {/* Desktop: table */}
      <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Candidate</th>
              {shown.map((c) => (
                <th key={c.header} className="px-4 py-3 font-medium">
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {referrals.map((r) => (
              <tr key={r.row}>
                <td className="px-4 py-3">
                  <CandidateName referral={r} />
                </td>
                {shown.map((c) => (
                  <td key={c.header} className="px-4 py-3 text-slate-800">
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
