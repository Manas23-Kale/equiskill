import { after } from "next/server";
import { authMessage, type AuthMessageKey } from "@/i18n/authMessages";
import { toLocale, type Locale } from "@/i18n/locales";
import { createSession, PORTAL_PATHS, type Session } from "@/lib/auth";
import { errorResponse, SetupError } from "@/lib/database";
import { isDemoLogin } from "@/lib/demo";
import { maskEmail } from "@/lib/format";
import { logDelivery } from "@/lib/mailer";
import { findLogin, typedMobile, type LoginProfile } from "@/lib/login";
import { OTP_TTL_SECONDS } from "@/lib/otp";
import { RESEND_SECONDS, saveCode, sendCode, waitForId } from "@/lib/otpCodes";
import { canDeliver, otpChannels, otpIsOn } from "@/lib/otpDelivery";
import { pinMatches } from "@/lib/pin";
import { clearLimits, hashedKey, perAddress, takeLimits, tooManyRequests } from "@/lib/rateLimit";

const WINDOW_SECONDS = 15 * 60;
const DAY_SECONDS = 24 * 60 * 60;
const MAX_PIN_TRIES = 5;
const MAX_PIN_TRIES_DAILY = 20;
// Generous, because a training centre may share one address.
const MAX_PER_ADDRESS = 60;

// One answer for a wrong ID, role or PIN, so nobody can find out who has an account.
const noMatch = (locale: Locale) => refuse(locale, "noMatch", 401);

/**
 * First step of login: { sidh_id, role, pin }. Answers in one of three ways:
 *   - a demo login gets a code to show on screen (no PIN is asked for);
 *   - with an OTP provider connected, a correct PIN gets a code sent to the person;
 *   - without one, a correct PIN logs candidates and employers in. Reviewers always need an OTP.
 * An optional { locale } sets the language of the email and of any message; anything unknown means English.
 * With { forgot_pin: true } instead of a PIN, it sends a code that can only be used to set a new PIN.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const locale = toLocale(body?.locale);
  if (typeof body?.sidh_id !== "string" || !body.sidh_id.trim()) {
    return refuse(locale, "enterId", 400);
  }

  try {
    const profile = await findLogin(body);
    if (profile && isDemoLogin(profile.sidh_id)) {
      const { code } = await saveCode(profile, "login");
      return reply({ demo_otp: code, masked_email: maskEmail(profile.email), resend_after: 0 });
    }

    const wait = await takeLimits([perAddress(request, "otp-request", MAX_PER_ADDRESS, WINDOW_SECONDS)]);
    if (wait) return tooManyRequests(wait, locale);
    if (body.forgot_pin === true) return await sendResetCode(profile, locale);

    if (typeof body.pin !== "string" || !/^\d{6}$/.test(body.pin)) {
      return refuse(locale, "enterPin", 400);
    }
    const tries = pinLimits(body, profile);
    const pinWait = await takeLimits(tries);
    // Without a working limit, a PIN could be guessed.
    if (pinWait === null) throw new SetupError();
    if (pinWait > 0) return tooManyRequests(pinWait, locale);
    if (!(await pinMatches(profile?.id ?? null, body.pin)) || !profile) {
      return noMatch(locale);
    }
    await clearLimits(tries);

    if (otpIsOn()) return await sendLoginCode(profile, locale);
    // A correct PIN is enough while no provider is connected, so no email is sent here.
    logDelivery(false, "OTP_OFF");
    const role = profile.role as Session["role"];
    if (role === "admin") {
      return refuse(locale, "reviewerNeedsOtp", 503);
    }
    await createSession({ profile_id: profile.id, sidh_id: profile.sidh_id, role, company_id: profile.company_id });
    return Response.json({ success: true, redirectTo: PORTAL_PATHS[role] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse("request-otp", error, locale);
  }
}

/** Counted for whatever was typed, so an unknown ID locks in the same way as a real one. */
function pinLimits(body: { sidh_id: string; role?: unknown }, profile: LoginProfile | null) {
  const typed = typedMobile(body.sidh_id) ?? body.sidh_id.trim().toUpperCase();
  return [
    { key: `pin:${hashedKey(`${typed}:${body.role}`)}`, max: MAX_PIN_TRIES, seconds: WINDOW_SECONDS },
    ...(profile ? [{ key: `pin-day:${profile.id}`, max: MAX_PIN_TRIES_DAILY, seconds: DAY_SECONDS }] : []),
  ];
}

async function sendLoginCode(profile: LoginProfile, locale: Locale): Promise<Response> {
  const channels = otpChannels(profile);
  if (channels.length === 0) {
    logDelivery(false, "NO_CHANNEL");
    return refuse(locale, "cannotSendOtp", 503);
  }
  const wait = await waitForId(profile.sidh_id);
  if (wait) return tooManyRequests(wait, locale);

  const sentBy = await sendCode(profile, channels, "login", locale);
  if (!sentBy) return refuse(locale, "otpNotSent", 502, { retry_after: RESEND_SECONDS });
  return reply({
    resend_after: RESEND_SECONDS,
    sms_sent_to: sentBy.name === "sms" ? sentBy.masked : null,
    email_sent_to: sentBy.name === "email" ? sentBy.masked : null,
  });
}

/**
 * Gives the same answer whether or not the account exists. A mail server that refuses this site is
 * reported to everyone alike, so that does not show it either. Anything else is only logged.
 */
async function sendResetCode(profile: LoginProfile | null, locale: Locale): Promise<Response> {
  if (!otpIsOn()) {
    logDelivery(false, "OTP_OFF");
    return refuse(locale, "resetNeedsOtp", 503);
  }
  if (!(await canDeliver())) return refuse(locale, "otpNotSent", 502, { retry_after: RESEND_SECONDS });
  if (profile) {
    // Sent after the reply, because waiting for the mail server would show that the account exists.
    after(async () => {
      try {
        const channels = otpChannels(profile);
        if (channels.length === 0) logDelivery(false, "NO_CHANNEL");
        else if (await waitForId(profile.sidh_id)) logDelivery(false, "RESEND_WAIT");
        else await sendCode(profile, channels, "reset", locale);
      } catch (error) {
        console.error("[request-otp] reset:", error instanceof Error ? error.message : "unknown error");
      }
    });
  } else {
    logDelivery(false, "NO_ACCOUNT");
  }
  return reply({ resend_after: RESEND_SECONDS });
}

const refuse = (locale: Locale, key: AuthMessageKey, status: number, extra?: object) =>
  Response.json({ error: authMessage(locale, key), ...extra }, { status });

const reply = (details: object) =>
  Response.json(
    { success: true, expires_in: OTP_TTL_SECONDS, sms_sent_to: null, email_sent_to: null, ...details },
    { headers: { "Cache-Control": "no-store" } },
  );
