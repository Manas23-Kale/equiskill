import "server-only";
import { createHmac } from "node:crypto";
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

/** One visitor's limit. Vercel sets these headers itself, so a visitor cannot forge them there. */
export function perAddress(request: Request, action: string, max: number, seconds: number): Limit {
  const address =
    request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  // Hashed with the server secret, so the table holds no readable addresses.
  const hash = createHmac("sha256", process.env.OTP_HASH_SECRET ?? "").update(`address:${address}`).digest("hex").slice(0, 32);
  return { key: `${action}:address:${hash}`, max, seconds };
}

export function tooManyRequests(seconds: number): Response {
  const minutes = Math.ceil(seconds / 60);
  const wait =
    seconds < 90 ? `${seconds} seconds` : seconds < 5400 ? `${minutes} minutes` : `${Math.ceil(minutes / 60)} hours`;
  return Response.json(
    { error: `Too many requests. Try again in ${wait}.`, retry_after: seconds },
    { status: 429, headers: { "Retry-After": String(seconds) } },
  );
}
