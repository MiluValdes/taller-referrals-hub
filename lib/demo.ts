/** Demo mode enables the sample-user sign-in. Never set DEMO_MODE in production. */
export const isDemoMode = () => process.env.DEMO_MODE === "true";
