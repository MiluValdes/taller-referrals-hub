import { ReferralsTable } from "@/components/ReferralsTable";
import { referralFormUrl } from "@/config/links";
import { suggestionTexts } from "@/config/suggestion";
import { getAdmissions } from "@/lib/admission";
import { getEchoRoles } from "@/lib/echo-stage";
import { getAllReferrals, getReferralsPageData } from "@/lib/referral-sheet";
import { requireUser } from "@/lib/session";
import { getSuggestions } from "@/lib/suggestion";

export default async function MyReferralsPage({
  searchParams,
}: {
  searchParams: Promise<{ referrer?: string | string[] }>;
}) {
  const user = await requireUser();
  const { referrer: param } = await searchParams;
  const referrer = typeof param === "string" && param.trim() ? param : undefined;

  let data: Awaited<ReturnType<typeof getReferralsPageData>> | null = null;
  try {
    data = await getReferralsPageData(user, referrer);
  } catch (error) {
    console.error("Could not read the referrals sheet:", error);
  }
  // Computed on every load; Echo answers are reused for at most 2 minutes (shared by both). Never throw.
  const [echoRoles, admissions] = data
    ? await Promise.all([getEchoRoles(data.referrals), getAdmissions(data.referrals, await getAllReferrals())])
    : [new Map(), new Map()];
  // Not awaited: the table renders first and each row's suggestion streams in when ready.
  const suggestions = data ? getSuggestions(data.referrals, admissions) : new Map();

  return (
    <section>
      <h1 className="text-2xl font-semibold">{user.isAdmin ? "All referrals" : "My referrals"}</h1>
      <p className="mt-1 text-neutral-300">
        {user.isAdmin ? "Every referral submitted through the form." : "Follow the people you referred to Taller."}
      </p>

      {data && user.isAdmin && (
        <form method="get" className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center">
          <label htmlFor="referrer" className="text-sm font-medium text-neutral-300">
            Referrer
          </label>
          <select
            id="referrer"
            name="referrer"
            defaultValue={referrer?.trim().toLowerCase() ?? ""}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900"
          >
            <option value="">All referrers</option>
            {data.referrers.map((r) => (
              <option key={r.email} value={r.email}>
                {r.name} ({r.email})
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-lg bg-brand-red px-3 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
          >
            Filter
          </button>
        </form>
      )}

      <div className="mt-6">
        {!data ? (
          <div className="rounded-xl border-2 border-amber-400 bg-white p-8 text-center text-neutral-900">
            <p className="font-medium">We couldn&rsquo;t load the referrals right now</p>
            <p className="mt-1 text-sm text-neutral-600">Please try again in a few minutes.</p>
          </div>
        ) : data.referrals.length === 0 ? (
          <div className="rounded-xl bg-white p-8 text-center text-neutral-900">
            <p className="font-medium">No referrals yet</p>
            <p className="mt-1 text-sm text-neutral-600">
              When you refer someone, they will show up here within a few minutes.
            </p>
            <a
              href={referralFormUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-block rounded-lg bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
            >
              Refer someone new
            </a>
          </div>
        ) : (
          <>
            <ReferralsTable
              referrals={data.referrals}
              echoRoles={echoRoles}
              admissions={admissions}
              suggestions={suggestions}
              showReferrer={user.isAdmin}
            />
            <p className="mt-3 text-sm text-neutral-400">{suggestionTexts.threshold}</p>
          </>
        )}
      </div>
    </section>
  );
}
