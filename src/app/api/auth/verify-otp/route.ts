import { createSession, PORTAL_PATHS, type Session } from "@/lib/auth";
import { findLogin } from "@/lib/login";
import { OTP_MAX_ATTEMPTS, verifyOtp } from "@/lib/otp";
import { isDemoId } from "@/lib/demo";
import { perAddress, takeLimits, tooManyRequests } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_PER_ADDRESS = 120;
const WINDOW_SECONDS = 15 * 60;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const code = typeof body?.otp_code === "string" ? body.otp_code.trim() : "";
  if (typeof body?.sidh_id !== "string" || !/^\d{6}$/.test(code)) {
    return Response.json({ error: "Enter your SIDH ID and the 6-digit OTP." }, { status: 400 });
  }

  let profile;
  try {
    profile = await findLogin(body);
    if (!profile || profile === "ambiguous" || !isDemoId(profile.sidh_id)) {
      const wait = await takeLimits([perAddress(request, "otp-verify", MAX_PER_ADDRESS, WINDOW_SECONDS)]);
      if (wait) return tooManyRequests(wait);
    }
  } catch (error) {
    return serverError(error as Error);
  }
  if (!profile || profile === "ambiguous") {
    return Response.json({ error: "This OTP has expired. Request a new one." }, { status: 400 });
  }
  const sidhId = profile.sidh_id;

  // Only the newest code counts; requesting another replaces the previous one.
  const { data: otp, error: otpError } = await supabaseAdmin
    .from("otp_verifications")
    .select("id, otp_code_hash, expires_at, attempts, verified")
    .eq("sidh_id", sidhId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (otpError) return serverError(otpError);

  if (!otp || otp.verified || new Date(otp.expires_at).getTime() <= Date.now()) {
    return Response.json({ error: "This OTP has expired. Request a new one." }, { status: 400 });
  }
  if (otp.attempts >= OTP_MAX_ATTEMPTS) {
    return Response.json({ error: "Too many wrong attempts. Request a new OTP." }, { status: 429 });
  }

  const matches = verifyOtp(sidhId, code, otp.otp_code_hash);

  // Apply only if the row is unchanged since we read it, so parallel requests
  // cannot get extra guesses or use the same code twice.
  const { data: updated, error: updateError } = await supabaseAdmin
    .from("otp_verifications")
    .update(matches ? { verified: true } : { attempts: otp.attempts + 1 })
    .eq("id", otp.id)
    .eq("attempts", otp.attempts)
    .eq("verified", false)
    .select("id");
  if (updateError) return serverError(updateError);
  if (updated.length === 0) {
    return Response.json({ error: "Another attempt is in progress. Please try again." }, { status: 409 });
  }

  if (!matches) {
    return Response.json(
      { error: "Incorrect OTP.", attempts_remaining: OTP_MAX_ATTEMPTS - otp.attempts - 1 },
      { status: 401 },
    );
  }

  // A code that arrived by SMS proves the person has this phone. Before the Phase 5 migration this finds nothing.
  const { data: sms } = await supabaseAdmin.from("otp_verifications").select("id").eq("id", otp.id).eq("sms_sent", true).maybeSingle();
  if (sms) await supabaseAdmin.from("profiles").update({ phone_verified_at: new Date().toISOString() }).eq("id", profile.id);

  const role = profile.role as Session["role"];
  await createSession({ profile_id: profile.id, sidh_id: sidhId, role, company_id: profile.company_id });
  return Response.json({ role, redirectTo: PORTAL_PATHS[role] });
}

function serverError(error: { message: string }) {
  console.error("[verify-otp]", error.message);
  return Response.json({ error: "Could not verify the OTP. Please try again." }, { status: 500 });
}
