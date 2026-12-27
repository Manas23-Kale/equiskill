import { demoIsOn, isDemoId } from "@/lib/demo";
import { maskEmail } from "@/lib/format";
import { findLogin } from "@/lib/login";
import { generateOtp, hashOtp, OTP_TTL_SECONDS } from "@/lib/otp";
import { otpChannels, sendOtp } from "@/lib/otpDelivery";
import { perAddress, takeLimits, tooManyRequests } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const RESEND_SECONDS = 60;
const WINDOW_SECONDS = 15 * 60;
const DAY_SECONDS = 24 * 60 * 60;
// Every new code brings 5 more guesses, so cap how many codes one ID can request.
const MAX_PER_ID = 10;
const MAX_PER_ID_DAILY = 30;
// Generous, because a training centre may share one address.
const MAX_PER_ADDRESS = 60;
// Limits the bill if someone abuses the form.
const DEFAULT_DAILY_LIMIT = 1000;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.sidh_id !== "string" || !body.sidh_id.trim()) {
    return Response.json({ error: "Enter a valid SIDH ID." }, { status: 400 });
  }

  try {
    const profile = await findLogin(body);
    // findLogin returns a DEMO- ID only while demo logins are open. Those show their code, so they skip the limits.
    const isDemo = profile !== null && profile !== "ambiguous" && isDemoId(profile.sidh_id);
    if (!isDemo) {
      const wait = await takeLimits([perAddress(request, "otp-request", MAX_PER_ADDRESS, WINDOW_SECONDS)]);
      if (wait) return tooManyRequests(wait);
    }
    if (profile === "ambiguous") {
      return Response.json({ error: "This mobile number has more than one account. Use your SIDH ID." }, { status: 409 });
    }
    if (!profile) {
      const error = body.role ? "No account with these details was found for this portal." : "SIDH ID not found.";
      return Response.json({ error }, { status: 404 });
    }
    const sidhId = profile.sidh_id;

    // Real users' codes must never reach production responses or logs.
    const revealOtp = process.env.NODE_ENV !== "production" || (isDemo && demoIsOn());
    const channels = isDemo ? [] : otpChannels(profile);
    if (!revealOtp && channels.length === 0) {
      return Response.json({ error: "We cannot send an OTP to this account yet. Please contact the project team." }, { status: 503 });
    }

    if (!isDemo) {
      const wait = await waitForId(sidhId, channels.length > 0);
      if (wait) return tooManyRequests(wait);
    }

    const code = generateOtp();
    const { data: saved, error: insertError } = await supabaseAdmin
      .from("otp_verifications")
      .insert({
        sidh_id: sidhId,
        email: profile.email,
        otp_code_hash: hashOtp(sidhId, code),
        expires_at: new Date(Date.now() + OTP_TTL_SECONDS * 1000).toISOString(),
      })
      .select("id")
      .single();
    if (insertError) throw new Error(insertError.message);

    const sentBy = await sendOtp(channels, code);
    if (sentBy) {
      const column = sentBy.name === "sms" ? "sms_sent" : "email_sent";
      const { error } = await supabaseAdmin.from("otp_verifications").update({ [column]: true }).eq("id", saved.id);
      if (error) console.error("[request-otp] could not record the delivery:", error.message);
    } else if (!revealOtp) {
      // Only the newest code works, so remove this one: a code that did arrive earlier stays usable.
      await supabaseAdmin.from("otp_verifications").delete().eq("id", saved.id);
      return Response.json(
        { error: "The OTP could not be sent. Wait a minute and try again.", retry_after: RESEND_SECONDS },
        { status: 502 },
      );
    }
    if (revealOtp) console.log(`[otp] ${sidhId}: ${code}`);

    return Response.json(
      {
        success: true,
        expires_in: OTP_TTL_SECONDS,
        resend_after: isDemo ? 0 : RESEND_SECONDS,
        sms_sent_to: sentBy?.name === "sms" ? sentBy.masked : null,
        email_sent_to: sentBy?.name === "email" ? sentBy.masked : null,
        // Outside demos, do not hint at the email of whoever owns the ID that was typed.
        ...(revealOtp && { demo_otp: code, masked_email: maskEmail(profile.email) }),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[request-otp]", error instanceof Error ? error.message : error);
    return Response.json({ error: "Could not send the OTP. Please try again." }, { status: 500 });
  }
}

/** Seconds until this ID may have another code, or 0. */
async function waitForId(sidhId: string, isSent: boolean): Promise<number> {
  const dailyLimit = Number(process.env.OTP_DAILY_LIMIT) || DEFAULT_DAILY_LIMIT;
  const wait = await takeLimits([
    { key: `otp-resend:${sidhId}`, max: 1, seconds: RESEND_SECONDS },
    { key: `otp-id:${sidhId}`, max: MAX_PER_ID, seconds: WINDOW_SECONDS },
    { key: `otp-id-day:${sidhId}`, max: MAX_PER_ID_DAILY, seconds: DAY_SECONDS },
    ...(isSent ? [{ key: "otp-sent-day", max: dailyLimit, seconds: DAY_SECONDS }] : []),
  ]);
  if (wait !== null) return wait;

  // Before the Phase 6 migration is run, use the saved codes instead.
  const { data, error } = await supabaseAdmin
    .from("otp_verifications")
    .select("created_at")
    .eq("sidh_id", sidhId)
    .gte("created_at", new Date(Date.now() - WINDOW_SECONDS * 1000).toISOString())
    .order("created_at", { ascending: false })
    .limit(MAX_PER_ID);
  if (error) throw new Error(error.message);
  if (data.length >= MAX_PER_ID) return WINDOW_SECONDS;
  const age = data.length > 0 ? (Date.now() - new Date(data[0].created_at).getTime()) / 1000 : RESEND_SECONDS;
  return Math.max(0, Math.ceil(RESEND_SECONDS - age));
}
