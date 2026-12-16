import { isDemoMode } from "@/lib/demo";

/**
 * Whether a data adapter should serve mock data: always in demo mode, and in non-production
 * when its credentials are missing. In production without credentials the adapter must fail
 * instead, so fake data never reaches real users.
 */
export const shouldUseMockData = (hasCredentials: boolean) =>
  isDemoMode() || (!hasCredentials && process.env.NODE_ENV !== "production");
