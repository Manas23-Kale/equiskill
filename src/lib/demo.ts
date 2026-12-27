/**
 * True on a local dev server, or when DEMO_MODE is "true". When false, DEMO- logins do not work,
 * codes are never shown, and demo wording is removed. Read on the server only.
 */
export const demoIsOn = () => process.env.NODE_ENV !== "production" || process.env.DEMO_MODE === "true";

/** Seeded sample people. Real SIDH and registration IDs never start like this. */
export const isDemoId = (sidhId: string) => sidhId.startsWith("DEMO-");
