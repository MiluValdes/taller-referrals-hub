import { JWT } from "google-auth-library";
import { unstable_cache } from "next/cache";
import { defaultSheetId, defaultSheetTab, sheetCacheSeconds } from "@/config/sheet";
import { shouldUseMockData } from "@/lib/data-mode";
import { listReferrers, parseReferralSheet, scopeReferrals, type Referral, type SheetCell } from "@/lib/referrals";
import { mockReferralSheet } from "@/mock/referral-sheet";

/** Raw values of the whole tab (header row first), from Google or from the mock sheet. */
async function readSheetValues(): Promise<SheetCell[][]> {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  if (shouldUseMockData(!!email && !!key)) return mockReferralSheet;
  if (!email || !key) {
    const missing = [!email && "GOOGLE_SERVICE_ACCOUNT_EMAIL", !key && "GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY"];
    throw new Error(`Referral sheet is not configured: missing ${missing.filter(Boolean).join(" and ")}`);
  }

  const client = new JWT({
    email,
    // Vercel env vars usually hold the key with literal "\n" sequences.
    key: key.replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
  });
  const sheetId = process.env.GOOGLE_SHEET_ID || defaultSheetId;
  const tab = process.env.GOOGLE_SHEET_TAB || defaultSheetTab;
  const range = `'${tab.replace(/'/g, "''")}'`;
  const res = await client.request<{ values?: SheetCell[][] }>({
    url: `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(range)}`,
    // Dates as serial numbers, so they don't depend on the sheet's locale.
    params: { valueRenderOption: "UNFORMATTED_VALUE", dateTimeRenderOption: "SERIAL_NUMBER" },
  });
  return res.data.values ?? [];
}

/**
 * Every referral in the sheet (all referrers), newest first. Server only.
 * Shared across requests for at most `sheetCacheSeconds`; failures are not cached.
 */
export const getAllReferrals = unstable_cache(
  async () => parseReferralSheet(await readSheetValues()),
  ["referral-sheet"],
  { revalidate: sheetCacheSeconds },
);

/** What the 'My referrals' page may show this user. */
export async function getReferralsPageData(
  user: { email: string; isAdmin: boolean },
  referrer?: string,
): Promise<{ referrals: Referral[]; referrers: { email: string; name: string }[] }> {
  const all = await getAllReferrals();
  return {
    referrals: scopeReferrals(all, user, referrer),
    referrers: user.isAdmin ? listReferrers(all) : [],
  };
}
