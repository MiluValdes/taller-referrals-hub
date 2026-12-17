import { ReferralsTable } from "@/components/ReferralsTable";
import { referralFormUrl } from "@/config/links";
import { pageTexts } from "@/config/page";
import { suggestionTexts } from "@/config/suggestion";
import { getAdmissions } from "@/lib/admission";
import { getEchoRoles } from "@/lib/echo-stage";
import { getAllReferrals, getReferralsPageData } from "@/lib/referral-sheet";
import { requireUser } from "@/lib/session";
import { getMatches } from "@/lib/suggestion";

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
  // Not awaited: the table renders first and each row's matches and Best fit stream in when ready.
  const matches = data ? getMatches(data.referrals, admissions) : new Map();
  const texts = user.isAdmin ? pageTexts.admin : pageTexts.referrer;

  return (
    <section>
      <p className="text-sm font-semibold tracking-widest text-brand-red uppercase">{texts.kicker}</p>
      <h1 className="mt-2 text-4xl font-bold sm:text-5xl md:text-[3.5rem] md:leading-tight">{texts.title}</h1>
      <p className="mt-2 max-w-2xl text-lg text-neutral-300">{texts.subtitle}</p>

      {data && user.isAdmin && (
        <form method="get" className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center">
          <label htmlFor="referrer" className="text-sm font-medium text-neutral-300">
            Referrer
          </label>
          <select
            id="referrer"
            name="referrer"
            defaultValue={referrer?.trim().toLowerCase() ?? ""}
            className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-sm text-neutral-900"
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
            className="rounded-full bg-brand-red px-5 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
          >
            Filter
          </button>
        </form>
      )}

      <div className="mt-8">
        {!data ? (
          <div className="rounded-card border-2 border-amber-400 bg-white p-8 text-center text-neutral-900 shadow-card">
            <p className="font-medium">We couldn&rsquo;t load the referrals right now</p>
            <p className="mt-1 text-sm text-neutral-600">Please try again in a few minutes.</p>
          </div>
        ) : data.referrals.length === 0 ? (
          <div className="rounded-card bg-white p-8 text-center text-neutral-900 shadow-card">
            <p className="font-medium">No referrals yet</p>
            <p className="mt-1 text-sm text-neutral-600">
              When you refer someone, they will show up here within a few minutes.
            </p>
            <a
              href={referralFormUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-block rounded-full bg-brand-red px-5 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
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
              matches={matches}
              showReferrer={user.isAdmin}
            />
            <p className="mt-6 rounded-2xl bg-red-100 px-5 py-4 text-sm text-red-900">{suggestionTexts.threshold}</p>
          </>
        )}
      </div>
    </section>
  );
}
