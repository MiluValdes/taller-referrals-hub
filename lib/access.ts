import { adminEmails, allowedDomains } from "@/config/access";

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** True when the email belongs to one of the allowed Taller domains. */
export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = normalizeEmail(email);
  return allowedDomains.some((domain) => normalized.endsWith(`@${domain.toLowerCase()}`));
}

/** True when the email is in the admin allowlist. */
export function isAdminEmail(email: string, admins: readonly string[] = adminEmails): boolean {
  const normalized = normalizeEmail(email);
  return admins.some((admin) => normalizeEmail(admin) === normalized);
}
