import { createSession, PORTAL_PATHS, type Session } from "@/lib/auth";
import { errorResponse } from "@/lib/database";
import { isDemoLogin } from "@/lib/demo";
import { findLogin } from "@/lib/login";
import { OTP_MAX_ATTEMPTS, verifyOtp } from "@/lib/otp";
import { pinProblem, savePin } from "@/lib/pin";
import { clearLimits, perAddress, takeLimits, tooManyRequests } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_PER_ADDRESS = 120;
const WINDOW_SECONDS = 15 * 60;

/** Second step of login: { sidh_id, role, otp_code }, plus new_pin after "forgot PIN". */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const code = typeof body?.otp_code === "string" ? body.otp_code.trim() : "";
  if (typeof body?.sidh_id !== "string" || !/^\d{6}$/.test(code)) {
    return Response.json({ error: "Enter your SIDH ID and the 6-digit OTP." }, { status: 400 });
  }

  if (body.new_pin !== undefined) {
    const problem = pinProblem(body.new_pin, null);
    if (problem) return Response.json({ error: problem }, { status: 400 });
  }

  try {
    const profile = await findLogin(body);
    if (!profile || !isDemoLogin(profile.sidh_id)) {
      const wait = await takeLimits([perAddress(request, "otp-verify", MAX_PER_ADDRESS, WINDOW_SECONDS)]);
      if (wait) return tooManyRequests(wait);
    }
    if (!profile) return Response.json({ error: BAD_OTP }, { status: 400 });
    const sidhId = profile.sidh_id;

    // Only the newest code counts; requesting another replaces the previous one.
    // All columns, because "purpose" is missing until the Phase 7 migration is run.
    const { data: otp, error: otpError } = await supabaseAdmin
      .from("otp_verifications")
      .select("*")
      .eq("sidh_id", sidhId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (otpError) throw new Error(otpError.message);

    if (!otp || otp.verified || new Date(otp.expires_at).getTime() <= Date.now()) {
      return Response.json({ error: BAD_OTP }, { status: 400 });
    }
    // A reset code was sent without checking a PIN, so it is only good for setting one. Its failures
    // all look the same, so they do not show whether the account exists.
    const isReset = otp.purpose === "reset";
    if (isReset && (body.new_pin === undefined || otp.attempts >= OTP_MAX_ATTEMPTS)) {
      return Response.json({ error: BAD_OTP }, { status: 400 });
    }
    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      return Response.json({ error: "Too many wrong attempts. Request a new OTP." }, { status: 429 });
    }

    const matches = verifyOtp(sidhId, code, otp.otp_code_hash);
    if (isReset && matches) {
      const problem = pinProblem(body.new_pin, profile.primary_phone);
      if (problem) return Response.json({ error: problem }, { status: 400 });
    }

    // Apply only if the row is unchanged since we read it, so parallel requests
    // cannot get extra guesses or use the same code twice.
    const { data: updated, error: updateError } = await supabaseAdmin
      .from("otp_verifications")
      .update(matches ? { verified: true } : { attempts: otp.attempts + 1 })
      .eq("id", otp.id)
      .eq("attempts", otp.attempts)
      .eq("verified", false)
      .select("id");
    if (updateError) throw new Error(updateError.message);
    if (updated.length === 0) {
      return Response.json({ error: "Another attempt is in progress. Please try again." }, { status: 409 });
    }
    if (!matches && isReset) return Response.json({ error: BAD_OTP }, { status: 400 });
    if (!matches) {
      return Response.json(
        { error: "Incorrect OTP.", attempts_remaining: OTP_MAX_ATTEMPTS - otp.attempts - 1 },
        { status: 401 },
      );
    }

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
    return errorResponse("verify-otp", error);
  }
}

const BAD_OTP = "This OTP is wrong or has expired. Check it, or request a new one.";
