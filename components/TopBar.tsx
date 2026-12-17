import Link from "next/link";
import { signOut } from "@/auth";
import { openPositionsUrl, referralFormUrl } from "@/config/links";

/** Two interlocking chain links, one red and one white (decorative). */
function LogoMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className="size-8 shrink-0 sm:size-9" fill="none" strokeWidth="3">
      <defs>
        <clipPath id="logo-crossing">
          <rect x="14" y="8" width="4" height="8" />
        </clipPath>
      </defs>
      <g transform="rotate(-45 16 16)">
        <rect x="3" y="11" width="16" height="10" rx="5" stroke="white" />
        <rect x="13" y="11" width="16" height="10" rx="5" stroke="#ff4040" />
        {/* The white link passes over the red one at the top crossing, so they read as interlocked. */}
        <rect x="3" y="11" width="16" height="10" rx="5" stroke="white" clipPath="url(#logo-crossing)" />
      </g>
    </svg>
  );
}

export function TopBar({ email }: { email: string }) {
  return (
    <header className="border-b border-white/10">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-4">
        <Link href="/" className="flex items-center gap-2 rounded-lg text-lg font-bold text-white sm:gap-2.5 sm:text-2xl">
          <LogoMark />
          Taller Referrals Hub
        </Link>

        <div className="flex min-w-0 items-center gap-3 sm:order-last">
          <span className="hidden truncate text-sm text-neutral-400 md:inline">{email}</span>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/sign-in" });
            }}
          >
            <button type="submit" className="rounded-full border border-white/70 px-4 py-1.5 text-sm font-medium text-white hover:bg-white/10">
              Sign out
            </button>
          </form>
        </div>

        <nav className="grid w-full grid-cols-2 gap-2 sm:ml-auto sm:flex sm:w-auto">
          <a
            href={referralFormUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-brand-red px-4 py-2 text-center text-sm font-semibold whitespace-nowrap text-white hover:bg-brand-red-hover"
          >
            Refer someone new
          </a>
          <a
            href={openPositionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-white px-4 py-2 text-center text-sm font-medium whitespace-nowrap text-white hover:bg-white/10"
          >
            Open positions
          </a>
        </nav>
      </div>
    </header>
  );
}
