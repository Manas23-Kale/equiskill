import "server-only";
import twilio from "twilio";

/** Null until the account details are set. A stuck request to Twilio fails after 10 seconds. */
export function twilioClient() {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN } = process.env;
  if (!TWILIO_ACCOUNT_SID?.startsWith("AC") || !TWILIO_AUTH_TOKEN) return null;
  return twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, { timeout: 10_000 });
}

/**
 * The public address of a path on this site, or null unless APP_BASE_URL is an https address.
 * Twilio signs the exact address it was given, so callers and the webhook must both use this.
 */
export function publicUrl(path: string): string | null {
  const base = process.env.APP_BASE_URL?.trim() ?? "";
  return base.startsWith("https://") && URL.canParse(base) ? new URL(path, base).toString() : null;
}
