import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { adminEmails } from "@/config/access";
import { isAdminEmail } from "@/lib/access";
import { isDemoMode } from "@/lib/demo";
import { sampleUsers } from "@/mock/users";

export type CurrentUser = {
  email: string;
  name: string | null;
  isAdmin: boolean;
};

/**
 * The signed-in user (server only). Redirects to sign-in when there is no session.
 * In demo mode the sample admin counts as an admin too.
 */
export async function requireUser(): Promise<CurrentUser> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) redirect("/sign-in");

  const admins = isDemoMode()
    ? [...adminEmails, ...sampleUsers.filter((u) => u.isAdmin).map((u) => u.email)]
    : adminEmails;

  return { email, name: session?.user?.name ?? null, isAdmin: isAdminEmail(email, admins) };
}
