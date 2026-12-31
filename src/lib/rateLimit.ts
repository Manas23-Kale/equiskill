import "server-only";
import { createHmac } from "node:crypto";
import { authMessage } from "@/i18n/authMessages";
import type { Locale } from "@/i18n/locales";
import { isMissingSchema } from "@/lib/database";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export interface Limit {
  key: string;
  max: number;
  seconds: number;
}

/**
 * Counts one use of each limit. Returns the seconds to wait, 0 when allowed, or null when
 * supabase/phase6_hardening.sql has not been run, so limits cannot be counted.
 */
export async function takeLimits(limits: Limit[]): Promise<number | null> {
  const { data, error } = await supabaseAdmin.rpc("take_rate_limits", { p_limits: limits });
  if (isMissingSchema(error)) {
    console.warn("[rate-limit] not active: run supabase/phase6_hardening.sql in Supabase.");
    return null;
  }
  if (error) throw new Error(`rate limit: ${error.message}`);
  return data;
}

/** Forgets what was counted, for example after a correct PIN. */
export async function clearLimits(limits: Pick<Limit, "key">[]): Promise<void> {
  const { error } = await supabaseAdmin.from("rate_limits").delete().in("key", limits.map(({ key }) => key));
  if (error) console.error("[rate-limit] could not clear:", error.message);
}

/** Hashed with the server secret, so the table holds no readable addresses or phone numbers. */
export const hashedKey = (value: string) =>
  createHmac("sha256", process.env.OTP_HASH_SECRET ?? "").update(`limit:${value}`).digest("hex").slice(0, 32);

/** One visitor's limit. Vercel sets these headers itself, so a visitor cannot forge them there. */
export function perAddress(request: Request, action: string, max: number, seconds: number): Limit {
  const address =
    request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  return { key: `${action}:address:${hashedKey(address)}`, max, seconds };
}

export function tooManyRequests(seconds: number, locale: Locale = "en"): Response {
  const minutes = Math.ceil(seconds / 60);
  const error =
    seconds < 90
      ? authMessage(locale, "waitSeconds", seconds)
      : seconds < 5400
        ? authMessage(locale, "waitMinutes", minutes)
        : authMessage(locale, "waitHours", Math.ceil(minutes / 60));
  return Response.json(
    { error, retry_after: seconds },
    { status: 429, headers: { "Retry-After": String(seconds) } },
  );
}
