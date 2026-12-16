import { adminEmails, allowedDomains } from "@/config/access";

const normalize = (email: string) => email.trim().toLowerCase();

/** True when the email belongs to one of the allowed Taller domains. */
export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = normalize(email);
  return allowedDomains.some((domain) => normalized.endsWith(`@${domain.toLowerCase()}`));
}

/** True when the email is in the admin allowlist. */
export function isAdminEmail(email: string, admins: readonly string[] = adminEmails): boolean {
  const normalized = normalize(email);
  return admins.some((admin) => normalize(admin) === normalized);
}
