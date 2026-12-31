import { authMessage } from "@/i18n/authMessages";
import { toLocale } from "@/i18n/locales";
import { createSession, PORTAL_PATHS, type Session } from "@/lib/auth";
import { errorResponse } from "@/lib/database";
import { isDemoLogin } from "@/lib/demo";
import { findLogin } from "@/lib/login";
import { OTP_MAX_ATTEMPTS, verifyOtp } from "@/lib/otp";
import { anotherTry, badOtp, latestCode, recordTry, tooManyTries, wrongCode } from "@/lib/otpCodes";
import { pinProblem, savePin } from "@/lib/pin";
import { clearLimits, perAddress, takeLimits, tooManyRequests } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_PER_ADDRESS = 120;
const WINDOW_SECONDS = 15 * 60;

/** Second step of login: { sidh_id, role, otp_code }, plus new_pin after "forgot PIN", and the locale for messages. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const locale = toLocale(body?.locale);
  const code = typeof body?.otp_code === "string" ? body.otp_code.trim() : "";
  if (typeof body?.sidh_id !== "string" || !/^\d{6}$/.test(code)) {
    return Response.json({ error: authMessage(locale, "enterIdAndOtp") }, { status: 400 });
  }

  if (body.new_pin !== undefined) {
    const problem = pinProblem(body.new_pin, null, locale);
    if (problem) return Response.json({ error: problem }, { status: 400 });
  }

  try {
    const profile = await findLogin(body);
    if (!profile || !isDemoLogin(profile.sidh_id)) {
      const wait = await takeLimits([perAddress(request, "otp-verify", MAX_PER_ADDRESS, WINDOW_SECONDS)]);
      if (wait) return tooManyRequests(wait, locale);
    }
    if (!profile) return badOtp(locale);
    const sidhId = profile.sidh_id;

    const otp = await latestCode(sidhId);
    if (!otp) return badOtp(locale);
    // A reset code was sent without checking a PIN, so it is only good for setting one. Its failures
    // all look the same, so they do not show whether the account exists.
    const isReset = otp.purpose === "reset";
    if (isReset && (body.new_pin === undefined || otp.attempts >= OTP_MAX_ATTEMPTS)) {
      return badOtp(locale);
    }
    if (otp.attempts >= OTP_MAX_ATTEMPTS) return tooManyTries(locale);

    const matches = verifyOtp(sidhId, code, otp.otp_code_hash);
    if (isReset && matches) {
      const problem = pinProblem(body.new_pin, profile.primary_phone, locale);
      if (problem) return Response.json({ error: problem }, { status: 400 });
    }

    if (!(await recordTry(otp, matches))) return anotherTry(locale);
    if (!matches) return isReset ? badOtp(locale) : wrongCode(otp, locale);

    if (isReset) {
      await savePin(profile.id, body.new_pin);
      await clearLimits([{ key: `pin-day:${profile.id}` }]);
    }
    // A code that arrived by SMS proves the person has this phone.
    if (otp.sms_sent) {
      await supabaseAdmin.from("profiles").update({ phone_verified_at: new Date().toISOString() }).eq("id", profile.id);
    }

    const role = profile.role as Session["role"];
    await createSession({ profile_id: profile.id, sidh_id: sidhId, role, company_id: profile.company_id });
    return Response.json({ role, redirectTo: PORTAL_PATHS[role] });
  } catch (error) {
    return errorResponse("verify-otp", error, locale);
  }
}
