export { auth as middleware } from "@/auth";

// Everything except the auth API, the sign-in pages and static assets requires a session.
export const config = {
  matcher: ["/((?!api/auth|sign-in|demo-sign-in|_next/static|_next/image|favicon.ico).*)"],
};
