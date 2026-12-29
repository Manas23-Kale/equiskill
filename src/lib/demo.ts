/**
 * The shared demo logins are open only while DEMO_MODE is exactly "true", on a dev server too.
 * Read on the server only.
 */
export const demoIsOn = () => process.env.DEMO_MODE === "true";

/** Seeded sample people. Real SIDH and registration IDs never start like this. */
export const isDemoId = (sidhId: string) => sidhId.startsWith("DEMO-");

/** The only accounts that get a code on screen. Other sample people cannot log in, and there is no demo reviewer. */
export const isDemoLogin = (sidhId: string) => ["DEMO-CANDIDATE", "DEMO-EMPLOYER"].includes(sidhId);
