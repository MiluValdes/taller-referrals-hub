import Link from "next/link";
import { signOut } from "@/auth";
import { openPositionsUrl, referralFormUrl } from "@/config/links";

export function TopBar({ email }: { email: string }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3">
        <Link href="/" className="font-semibold text-slate-900">
          Referrals Hub
        </Link>

        <div className="flex min-w-0 items-center gap-3 sm:order-last">
          <span className="hidden truncate text-sm text-slate-500 md:inline">{email}</span>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/sign-in" });
            }}
          >
            <button type="submit" className="text-sm text-slate-600 hover:text-slate-900">
              Sign out
            </button>
          </form>
        </div>

        <nav className="grid w-full grid-cols-2 gap-2 sm:ml-auto sm:flex sm:w-auto">
          <a
            href={referralFormUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-indigo-600 px-3 py-2 text-center text-sm font-medium whitespace-nowrap text-white hover:bg-indigo-700"
          >
            Refer someone new
          </a>
          <a
            href={openPositionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-slate-300 px-3 py-2 text-center text-sm font-medium whitespace-nowrap text-slate-700 hover:bg-slate-100"
          >
            Open positions
          </a>
        </nav>
      </div>
    </header>
  );
}
