import { createSession, PORTAL_PATHS, type Session } from "@/lib/auth";
import { errorResponse, SetupError } from "@/lib/database";
import { isDemoLogin } from "@/lib/demo";
import { maskEmail } from "@/lib/format";
import { findLogin, typedMobile, type LoginProfile } from "@/lib/login";
import { generateOtp, hashOtp, OTP_TTL_SECONDS } from "@/lib/otp";
import { otpChannels, otpIsOn, sendOtp, type OtpChannel } from "@/lib/otpDelivery";
import { pinMatches } from "@/lib/pin";
import { clearLimits, hashedKey, perAddress, takeLimits, tooManyRequests } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const RESEND_SECONDS = 60;
const WINDOW_SECONDS = 15 * 60;
const DAY_SECONDS = 24 * 60 * 60;
const MAX_PIN_TRIES = 5;
const MAX_PIN_TRIES_DAILY = 20;
// Every new code brings 5 more guesses, so cap how many codes one ID can request.
const MAX_PER_ID = 10;
const MAX_PER_ID_DAILY = 30;
// Generous, because a training centre may share one address.
const MAX_PER_ADDRESS = 60;
// Limits the bill if someone abuses the form.
const DEFAULT_DAILY_LIMIT = 1000;

// One answer for a wrong ID, role or PIN, so nobody can find out who has an account.
const NO_MATCH =
  "These details do not match an account for this portal. If you share your mobile number with another account, use your SIDH or registration ID.";

/**
 * First step of login: { sidh_id, role, pin }. Answers in one of three ways:
 *   - a demo login gets a code to show on screen (no PIN is asked for);
 *   - with an OTP provider connected, a correct PIN gets a code sent to the person;
 *   - without one, a correct PIN logs candidates and employers in. Reviewers always need an OTP.
 * With { forgot_pin: true } instead of a PIN, it sends a code that can only be used to set a new PIN.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.sidh_id !== "string" || !body.sidh_id.trim()) {
    return Response.json({ error: "Enter your SIDH ID, registration ID or mobile number." }, { status: 400 });
  }

  try {
    const profile = await findLogin(body);
    if (profile && isDemoLogin(profile.sidh_id)) {
      const { code } = await saveCode(profile, "login");
      return reply({ demo_otp: code, masked_email: maskEmail(profile.email), resend_after: 0 });
    }

    const wait = await takeLimits([perAddress(request, "otp-request", MAX_PER_ADDRESS, WINDOW_SECONDS)]);
    if (wait) return tooManyRequests(wait);
    if (body.forgot_pin === true) return await sendResetCode(profile);

    if (typeof body.pin !== "string" || !/^\d{6}$/.test(body.pin)) {
      return Response.json({ error: "Enter your 6-digit PIN." }, { status: 400 });
    }
    const tries = pinLimits(body, profile);
    const pinWait = await takeLimits(tries);
    // Without a working limit, a PIN could be guessed.
    if (pinWait === null) throw new SetupError();
    if (pinWait > 0) return tooManyRequests(pinWait);
    if (!(await pinMatches(profile?.id ?? null, body.pin)) || !profile) {
      return Response.json({ error: NO_MATCH }, { status: 401 });
    }
    await clearLimits(tries);

    if (otpIsOn()) return await sendLoginCode(profile);
    const role = profile.role as Session["role"];
    if (role === "admin") {
      return Response.json({ error: "Reviewer logins need an OTP, and OTP delivery is not connected yet." }, { status: 503 });
    }
    await createSession({ profile_id: profile.id, sidh_id: profile.sidh_id, role, company_id: profile.company_id });
    return Response.json({ success: true, redirectTo: PORTAL_PATHS[role] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse("request-otp", error);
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

async function sendLoginCode(profile: LoginProfile): Promise<Response> {
  const channels = otpChannels(profile);
  if (channels.length === 0) {
    return Response.json({ error: "We cannot send an OTP to this account. Please contact the project team." }, { status: 503 });
  }
  const wait = await waitForId(profile.sidh_id);
  if (wait) return tooManyRequests(wait);

  const sentBy = await sendCode(profile, channels, "login");
  if (!sentBy) {
    return Response.json(
      { error: "The OTP could not be sent. Wait a minute and try again.", retry_after: RESEND_SECONDS },
      { status: 502 },
    );
  }
  return reply({
    resend_after: RESEND_SECONDS,
    sms_sent_to: sentBy.name === "sms" ? sentBy.masked : null,
    email_sent_to: sentBy.name === "email" ? sentBy.masked : null,
  });
}

/** Always gives the same answer, whether or not the account exists. */
async function sendResetCode(profile: LoginProfile | null): Promise<Response> {
  if (!otpIsOn()) {
    return Response.json(
      { error: "A PIN can be reset only by OTP, and OTP delivery is not connected yet. Please contact the project team." },
      { status: 503 },
    );
  }
  if (profile) {
    const channels = otpChannels(profile);
    if (channels.length > 0 && !(await waitForId(profile.sidh_id))) await sendCode(profile, channels, "reset");
  }
  return reply({ resend_after: RESEND_SECONDS });
}

const reply = (details: object) =>
  Response.json(
    { success: true, expires_in: OTP_TTL_SECONDS, sms_sent_to: null, email_sent_to: null, ...details },
    { headers: { "Cache-Control": "no-store" } },
  );

async function saveCode(profile: LoginProfile, purpose: "login" | "reset") {
  const code = generateOtp();
  const { data, error } = await supabaseAdmin
    .from("otp_verifications")
    .insert({
      sidh_id: profile.sidh_id,
      email: profile.email,
      otp_code_hash: hashOtp(profile.sidh_id, code),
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
async function sendCode(profile: LoginProfile, channels: OtpChannel[], purpose: "login" | "reset") {
  const { id, code } = await saveCode(profile, purpose);
  const sentBy = await sendOtp(channels, code);
  if (!sentBy) {
    // Only the newest code works, so remove this one: a code that did arrive earlier stays usable.
    await supabaseAdmin.from("otp_verifications").delete().eq("id", id);
    return null;
  }
  const column = sentBy.name === "sms" ? "sms_sent" : "email_sent";
  const { error } = await supabaseAdmin.from("otp_verifications").update({ [column]: true }).eq("id", id);
  if (error) console.error("[request-otp] could not record the delivery:", error.message);
  return sentBy;
}

/** Seconds until this ID may have another code, or 0. */
async function waitForId(sidhId: string): Promise<number> {
  const wait = await takeLimits([
    { key: `otp-resend:${sidhId}`, max: 1, seconds: RESEND_SECONDS },
    { key: `otp-id:${sidhId}`, max: MAX_PER_ID, seconds: WINDOW_SECONDS },
    { key: `otp-id-day:${sidhId}`, max: MAX_PER_ID_DAILY, seconds: DAY_SECONDS },
    { key: "otp-sent-day", max: Number(process.env.OTP_DAILY_LIMIT) || DEFAULT_DAILY_LIMIT, seconds: DAY_SECONDS },
  ]);
  if (wait === null) throw new SetupError();
  return wait;
}
