import NextAuth from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { isAllowedEmail } from "@/lib/access";
import { isDemoMode } from "@/lib/demo";
import { sampleUsers } from "@/mock/users";

const providers: Provider[] = [
  Google({ authorization: { params: { prompt: "select_account" } } }),
];

// The demo provider only exists in demo mode, so it can't be used in production.
if (isDemoMode()) {
  providers.push(
    Credentials({
      id: "demo",
      name: "Demo",
      credentials: { email: {} },
      authorize(credentials) {
        const user = sampleUsers.find((u) => u.email === credentials.email);
        return user ? { id: user.email, name: user.name, email: user.email } : null;
      },
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  pages: { signIn: "/sign-in", error: "/sign-in" },
  callbacks: {
    // Server-side domain check on the verified email (the Google "hd" hint is not trusted).
    signIn({ account, profile, user }) {
      if (account?.provider === "google") {
        return profile?.email_verified === true && isAllowedEmail(profile.email);
      }
      return isAllowedEmail(user.email);
    },
    // Used by middleware: every matched route needs a session.
    authorized({ auth }) {
      return !!auth?.user;
    },
  },
});
