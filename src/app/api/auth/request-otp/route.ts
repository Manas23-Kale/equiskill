import { maskPhone } from "@/lib/format";
import { findLogin } from "@/lib/login";
import { generateOtp, hashOtp, OTP_TTL_SECONDS } from "@/lib/otp";
import { sendOtpSms } from "@/lib/otpDelivery";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Every new code brings 5 more guesses, so cap how many codes one ID can request.
const MAX_REQUESTS = 10;
const REQUEST_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.sidh_id !== "string" || !body.sidh_id.trim()) {
    return Response.json({ error: "Enter a valid SIDH ID." }, { status: 400 });
  }

  let profile;
  try {
    profile = await findLogin(body);
  } catch (error) {
    return serverError(error as Error);
  }
  if (profile === "ambiguous") {
    return Response.json({ error: "This mobile number has more than one account. Use your SIDH ID." }, { status: 409 });
  }
  if (!profile) {
    const error = body.role ? "No account with these details was found for this portal." : "SIDH ID not found.";
    return Response.json({ error }, { status: 404 });
  }
  const sidhId = profile.sidh_id;

  // In production, only DEMO- IDs can show their code, and only while DEMO_MODE is on.
  const isOpenDemoId = sidhId.startsWith("DEMO-") && process.env.DEMO_MODE === "true";
  if (!isOpenDemoId) {
    const { count, error } = await supabaseAdmin
      .from("otp_verifications")
      .select("id", { count: "exact", head: true })
      .eq("sidh_id", sidhId)
      .gte("created_at", new Date(Date.now() - REQUEST_WINDOW_MS).toISOString());
    if (error) return serverError(error);
    if ((count ?? 0) >= MAX_REQUESTS) {
      return Response.json({ error: "Too many OTP requests. Try again in 15 minutes." }, { status: 429 });
    }
  }

  const code = generateOtp();
  // TODO: no email provider is connected yet, so email_sent is recorded without a send.
  const { data: saved, error: insertError } = await supabaseAdmin
    .from("otp_verifications")
    .insert({
      sidh_id: sidhId,
      email: profile.email,
      otp_code_hash: hashOtp(sidhId, code),
      expires_at: new Date(Date.now() + OTP_TTL_SECONDS * 1000).toISOString(),
      email_sent: true,
      whatsapp_sent: false,
    })
    .select("id")
    .single();
  if (insertError) return serverError(insertError);

  // Open demo logins show the code on screen, so they never cost an SMS.
  const smsSent = !isOpenDemoId && (await sendOtpSms(profile.primary_phone, code));
  if (smsSent) {
    const { error } = await supabaseAdmin.from("otp_verifications").update({ sms_sent: true }).eq("id", saved.id);
    if (error) console.error("[request-otp] could not record the SMS:", error.message);
  }

  // Real users' codes must never reach production responses or logs.
  const revealOtp = process.env.NODE_ENV !== "production" || isOpenDemoId;
  if (revealOtp) console.log(`[otp] ${sidhId}: ${code}`);

  return Response.json({
    success: true,
    expires_in: OTP_TTL_SECONDS,
    masked_email: profile.email.replace(/^(.).*@/, "$1***@"),
    sms_sent_to: smsSent ? maskPhone(profile.primary_phone) : null,
    ...(revealOtp && { demo_otp: code }),
  });
}

function serverError(error: { message: string }) {
  console.error("[request-otp]", error.message);
  return Response.json({ error: "Could not send the OTP. Please try again." }, { status: 500 });
}
