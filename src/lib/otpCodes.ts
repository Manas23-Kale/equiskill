import "server-only";
import { authMessage, type AuthMessageKey } from "@/i18n/authMessages";
import type { Locale } from "@/i18n/locales";
import { SetupError } from "@/lib/database";
import type { OtpPurpose } from "@/lib/emails";
import { maskEmail } from "@/lib/format";
import { generateOtp, hashOtp, OTP_MAX_ATTEMPTS, OTP_TTL_SECONDS, verifyOtp } from "@/lib/otp";
import { otpChannels, sendOtp, type OtpChannel } from "@/lib/otpDelivery";
import { hashedKey, takeLimits, tooManyRequests } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Codes in otp_verifications: saving, sending, limiting and using them. Only the newest code of an ID counts.

export const RESEND_SECONDS = 60;
const WINDOW_SECONDS = 15 * 60;
const DAY_SECONDS = 24 * 60 * 60;
// Every new code brings 5 more guesses, so cap how many codes one ID can request.
const MAX_PER_ID = 10;
const MAX_PER_ID_DAILY = 30;
// Limits the bill if someone abuses the form.
const DEFAULT_DAILY_LIMIT = 1000;

/** Who a code is for: a login ID, or a stand-in for someone still registering. */
interface Owner {
  sidh_id: string;
  email: string;
}

export async function saveCode(owner: Owner, purpose: OtpPurpose) {
  const code = generateOtp();
  const { data, error } = await supabaseAdmin
    .from("otp_verifications")
    .insert({
      sidh_id: owner.sidh_id,
      email: owner.email,
      otp_code_hash: hashOtp(owner.sidh_id, code),
      expires_at: new Date(Date.now() + OTP_TTL_SECONDS * 1000).toISOString(),
      // Left out for logins, so demo logins work before the Phase 7 migration is run.
      ...(purpose === "reset" && { purpose }),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return { id: data.id as string, code };
}

/** The code itself goes only to the provider: never into a response or a log. */
export async function sendCode(owner: Owner, channels: OtpChannel[], purpose: OtpPurpose, locale: Locale) {
  const { id, code } = await saveCode(owner, purpose);
  const sentBy = await sendOtp(channels, code, purpose, locale);
  if (!sentBy) {
    // Only the newest code works, so remove this one: a code that did arrive earlier stays usable.
    await supabaseAdmin.from("otp_verifications").delete().eq("id", id);
    return null;
  }
  const column = sentBy.name === "sms" ? "sms_sent" : "email_sent";
  const { error } = await supabaseAdmin.from("otp_verifications").update({ [column]: true }).eq("id", id);
  if (error) console.error("[otp] could not record the delivery:", error.message);
  return sentBy;
}

/** Seconds until this ID may have another code, or 0. */
export async function waitForId(id: string): Promise<number> {
  const wait = await takeLimits([
    { key: `otp-resend:${id}`, max: 1, seconds: RESEND_SECONDS },
    { key: `otp-id:${id}`, max: MAX_PER_ID, seconds: WINDOW_SECONDS },
    { key: `otp-id-day:${id}`, max: MAX_PER_ID_DAILY, seconds: DAY_SECONDS },
    { key: "otp-sent-day", max: Number(process.env.OTP_DAILY_LIMIT) || DEFAULT_DAILY_LIMIT, seconds: DAY_SECONDS },
  ]);
  if (wait === null) throw new SetupError();
  return wait;
}

export interface SavedCode {
  id: string;
  otp_code_hash: string;
  attempts: number;
  purpose?: string;
  sms_sent?: boolean;
}

/** The newest code of this ID, or null if it was used or has expired. */
export async function latestCode(id: string): Promise<SavedCode | null> {
  // All columns, because "purpose" is missing until the Phase 7 migration is run.
  const { data, error } = await supabaseAdmin
    .from("otp_verifications")
    .select("*")
    .eq("sidh_id", id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return !data || data.verified || new Date(data.expires_at).getTime() <= Date.now() ? null : data;
}

/** Uses up the code, or counts a wrong try. False when another request got there first. */
export async function recordTry(otp: SavedCode, matches: boolean): Promise<boolean> {
  // Apply only if the row is unchanged since we read it, so parallel requests
  // cannot get extra guesses or use the same code twice.
  const { data, error } = await supabaseAdmin
    .from("otp_verifications")
    .update(matches ? { verified: true } : { attempts: otp.attempts + 1 })
    .eq("id", otp.id)
    .eq("attempts", otp.attempts)
    .eq("verified", false)
    .select("id");
  if (error) throw new Error(error.message);
  return data.length > 0;
}

const refuse = (locale: Locale, key: AuthMessageKey, status: number, extra?: object) =>
  Response.json({ error: authMessage(locale, key), ...extra }, { status });
export const badOtp = (locale: Locale) => refuse(locale, "badOtp", 400);
export const tooManyTries = (locale: Locale) => refuse(locale, "tooManyTries", 429);
export const anotherTry = (locale: Locale) => refuse(locale, "anotherTry", 409);
export const wrongCode = (otp: SavedCode, locale: Locale) => refuse(locale, "wrongOtp", 401, { attempts_remaining: OTP_MAX_ATTEMPTS - otp.attempts - 1 });

/**
 * Checks that someone registering can read their email, before an account exists. Without a code it
 * sends one. Returns the response to give, or null once the code is right. The code is tied to the
 * email address, so it cannot confirm another one.
 */
export async function confirmNewEmail(email: string, code: unknown, locale: Locale): Promise<Response | null> {
  const owner = { sidh_id: `NEW-${hashedKey(`new:${email}`).toUpperCase()}`, email: maskEmail(email) };
  if (code === undefined) {
    const wait = await waitForId(owner.sidh_id);
    if (wait) return tooManyRequests(wait, locale);
    const sentBy = await sendCode(owner, otpChannels({ primary_phone: null, email }), "register", locale);
    if (!sentBy) return refuse(locale, "otpNotSentTo", 502, { retry_after: RESEND_SECONDS });
    return Response.json(
      { otp_required: true, email_sent_to: sentBy.masked, expires_in: OTP_TTL_SECONDS, resend_after: RESEND_SECONDS },
      { status: 202, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return refuse(locale, "enterOtp", 400);
  const otp = await latestCode(owner.sidh_id);
  if (!otp) return badOtp(locale);
  if (otp.attempts >= OTP_MAX_ATTEMPTS) return tooManyTries(locale);
  const matches = verifyOtp(owner.sidh_id, code, otp.otp_code_hash);
  if (!(await recordTry(otp, matches))) return anotherTry(locale);
  return matches ? null : wrongCode(otp, locale);
}
