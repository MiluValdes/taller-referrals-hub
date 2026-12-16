import { notFound } from "next/navigation";
import { connection } from "next/server";
import { signIn } from "@/auth";
import { isDemoMode } from "@/lib/demo";
import { sampleUsers } from "@/mock/users";

export default async function DemoSignInPage() {
  // Read DEMO_MODE on each request, not once at build time.
  await connection();
  if (!isDemoMode()) notFound();

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 text-neutral-900 shadow-sm">
        <h1 className="text-center text-2xl font-semibold">Demo sign-in</h1>
        <p className="mt-2 text-center text-sm text-neutral-600">Choose who you want to be.</p>

        <form
          className="mt-6 space-y-2"
          action={async (formData: FormData) => {
            "use server";
            await signIn("demo", { email: formData.get("email"), redirectTo: "/" });
          }}
        >
          {sampleUsers.map((user) => (
            <button
              key={user.email}
              type="submit"
              name="email"
              value={user.email}
              className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-left hover:bg-neutral-100"
            >
              <span className="block font-medium">
                {user.name}
                {user.isAdmin && (
                  <span className="ml-2 rounded px-1.5 py-0.5 text-xs font-semibold text-brand-red-dark ring-1 ring-brand-red ring-inset">
                    Admin
                  </span>
                )}
              </span>
              <span className="block truncate text-sm text-neutral-500">{user.email}</span>
            </button>
          ))}
        </form>
      </div>
    </main>
  );
}
