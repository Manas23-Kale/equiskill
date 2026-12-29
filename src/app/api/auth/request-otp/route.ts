import { after } from "next/server";
import { createSession, PORTAL_PATHS, type Session } from "@/lib/auth";
import { errorResponse, SetupError } from "@/lib/database";
import { isDemoLogin } from "@/lib/demo";
import { maskEmail } from "@/lib/format";
import { findLogin, typedMobile, type LoginProfile } from "@/lib/login";
import { OTP_TTL_SECONDS } from "@/lib/otp";
import { RESEND_SECONDS, saveCode, sendCode, waitForId } from "@/lib/otpCodes";
import { otpChannels, otpIsOn } from "@/lib/otpDelivery";
import { pinMatches } from "@/lib/pin";
import { clearLimits, hashedKey, perAddress, takeLimits, tooManyRequests } from "@/lib/rateLimit";

const WINDOW_SECONDS = 15 * 60;
const DAY_SECONDS = 24 * 60 * 60;
const MAX_PIN_TRIES = 5;
const MAX_PIN_TRIES_DAILY = 20;
// Generous, because a training centre may share one address.
const MAX_PER_ADDRESS = 60;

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
    // Sent after the reply, because waiting for the mail server would show that the account exists.
    after(async () => {
      try {
        const channels = otpChannels(profile);
        if (channels.length > 0 && !(await waitForId(profile.sidh_id))) await sendCode(profile, channels, "reset");
      } catch (error) {
        console.error("[request-otp] reset:", error instanceof Error ? error.message : "unknown error");
      }
    });
  }
  return reply({ resend_after: RESEND_SECONDS });
}

const reply = (details: object) =>
  Response.json(
    { success: true, expires_in: OTP_TTL_SECONDS, sms_sent_to: null, email_sent_to: null, ...details },
    { headers: { "Cache-Control": "no-store" } },
  );
