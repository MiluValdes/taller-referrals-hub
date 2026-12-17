import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { isDemoMode } from "@/lib/demo";

const errorMessages: Record<string, string> = {
  AccessDenied:
    "The Referrals Hub is only for Taller accounts. Please sign in with your @tallertechnologies.net or @tallertechnologies.com Google account.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if ((await auth())?.user) redirect("/");

  const { error } = await searchParams;
  const errorMessage = error
    ? (errorMessages[error] ?? "Something went wrong while signing in. Please try again.")
    : null;

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-card bg-white p-8 text-center text-neutral-900 shadow-card">
        <h1 className="text-2xl font-semibold">Referrals Hub</h1>
        <p className="mt-2 text-sm text-neutral-600">Follow the people you referred to Taller.</p>

        {errorMessage && (
          <p role="alert" className="mt-6 rounded-2xl bg-amber-50 p-4 text-left text-sm text-amber-900">
            {errorMessage}
          </p>
        )}

        <form
          className="mt-6"
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <button
            type="submit"
            className="w-full rounded-full bg-brand-red px-4 py-2.5 font-semibold text-white hover:bg-brand-red-hover"
          >
            Sign in with Google
          </button>
        </form>

        {isDemoMode() && (
          <Link href="/demo-sign-in" className="mt-4 inline-block text-sm font-medium text-brand-red-dark hover:underline">
            Use a demo account
          </Link>
        )}
      </div>
    </main>
  );
}
