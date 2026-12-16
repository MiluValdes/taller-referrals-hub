import Link from "next/link";
import { signOut } from "@/auth";
import { openPositionsUrl, referralFormUrl } from "@/config/links";

export function TopBar({ email }: { email: string }) {
  return (
    <header className="border-b border-white/10 bg-brand-black">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3">
        <Link href="/" className="font-semibold text-white">
          Referrals Hub
        </Link>

        <div className="flex min-w-0 items-center gap-3 sm:order-last">
          <span className="hidden truncate text-sm text-neutral-400 md:inline">{email}</span>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/sign-in" });
            }}
          >
            <button type="submit" className="rounded-lg border border-neutral-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/10">
              Sign out
            </button>
          </form>
        </div>

        <nav className="grid w-full grid-cols-2 gap-2 sm:ml-auto sm:flex sm:w-auto">
          <a
            href={referralFormUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-brand-red px-3 py-2 text-center text-sm font-semibold whitespace-nowrap text-white hover:bg-brand-red-hover"
          >
            Refer someone new
          </a>
          <a
            href={openPositionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-neutral-500 px-3 py-2 text-center text-sm font-medium whitespace-nowrap text-white hover:bg-white/10"
          >
            Open positions
          </a>
        </nav>
      </div>
    </header>
  );
}
