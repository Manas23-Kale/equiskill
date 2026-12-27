import twilio from "twilio";
import { denyUnlessRole } from "@/lib/auth";
import { isMissingSchema } from "@/lib/database";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const INDIAN_MOBILE = /^\+91[6-9]\d{9}$/;
// Seeded numbers: +91 followed by 0 can never connect.
const PLACEHOLDER_PHONE = /^\+910\d{9}$/;

interface OutcomeWithPhones {
  profile_id: string;
  profile: { primary_phone: string | null; secondary_phone: string | null };
}

export async function POST(request: Request) {
  const denied = await denyUnlessRole("admin");
  if (denied) return denied;

  const body = await request.json().catch(() => null);
  const outcomeId = body?.candidate_outcome_id;
  const contactType: unknown = body?.contact_type;
  if (typeof outcomeId !== "string" || !UUID.test(outcomeId)) {
    return Response.json({ error: "candidate_outcome_id must be a valid ID." }, { status: 400 });
  }
  if (contactType !== "primary" && contactType !== "secondary") {
    return Response.json({ error: "contact_type must be primary or secondary." }, { status: 400 });
  }
  let overridePhone: string | null = null;
  if (body.override_phone) {
    overridePhone = String(body.override_phone).replace(/[\s-]/g, "");
    if (!INDIAN_MOBILE.test(overridePhone)) {
      return Response.json({ error: "override_phone must be +91 and a 10-digit mobile number." }, { status: 400 });
    }
  }

  const { data: outcome, error: outcomeError } = await supabaseAdmin
    .from("candidate_outcomes")
    .select("profile_id, profile:profiles!candidate_outcomes_profile_id_fkey!inner(primary_phone, secondary_phone)")
    .eq("id", outcomeId)
    .maybeSingle()
    .overrideTypes<OutcomeWithPhones, { merge: false }>();
  if (outcomeError) return serverError(outcomeError.message);
  if (!outcome) return Response.json({ error: "Candidate outcome not found." }, { status: 404 });

  // Calling a number on record needs consent. Seeded records without a skills profile predate this choice.
  if (!overridePhone) {
    const consent = await supabaseAdmin
      .from("candidate_profiles")
      .select("consent_followup")
      .eq("profile_id", outcome.profile_id)
      .maybeSingle();
    if (consent.error && !isMissingSchema(consent.error)) return serverError(consent.error.message);
    if (consent.data && !consent.data.consent_followup) {
      return Response.json({ error: "This candidate has not agreed to follow-up calls." }, { status: 409 });
    }
  }

  const targetPhone = overridePhone ?? outcome.profile[`${contactType}_phone`];
  if (!targetPhone) {
    return Response.json({ error: `No ${contactType} phone number is on record.` }, { status: 422 });
  }
  const simulated = PLACEHOLDER_PHONE.test(targetPhone);
  if (!simulated && !INDIAN_MOBILE.test(targetPhone)) {
    return Response.json({ error: `The ${contactType} phone number on record is not callable.` }, { status: 422 });
  }

  // Log before dialling, so no call can go unrecorded.
  const { data: log, error: logError } = await supabaseAdmin
    .from("call_logs")
    .insert({
      candidate_outcome_id: outcomeId,
      target_phone: targetPhone,
      contact_type: contactType,
      status: simulated ? "completed" : "queued",
      notes: simulated
        ? "SIMULATED: demo number, no call was placed."
        : overridePhone
          ? "Live call to an override number."
          : "Live call to the number on record.",
    })
    .select("id, status")
    .single();
  if (logError) return serverError(logError.message);
  if (simulated) {
    return Response.json({ success: true, simulated: true, call_log_id: log.id, status: log.status });
  }

  let call: { sid: string; status: string };
  try {
    call = await placeCall(targetPhone, contactType, log.id);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown error";
    console.error("[call-followup] Twilio:", reason);
    await updateLog(log.id, { status: "failed", notes: `Call failed: ${reason}` });
    return Response.json({ error: `The call could not be placed: ${reason}`, call_log_id: log.id }, { status: 502 });
  }

  // Only the ID: the status webhook may already have moved the status past the one returned here.
  await updateLog(log.id, { twilio_call_sid: call.sid });
  return Response.json({
    success: true,
    simulated: false,
    call_log_id: log.id,
    twilio_call_sid: call.sid,
    status: call.status,
  });
}

async function placeCall(to: string, contactType: "primary" | "secondary", logId: string) {
  const { APP_BASE_URL, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER, TWILIO_VOICE_TEMPLATE_URL } = process.env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_PHONE_NUMBER || !TWILIO_VOICE_TEMPLATE_URL) {
    throw new Error("Twilio is not configured.");
  }
  // Lets the voice template play the privacy-safe script to secondary contacts.
  const url = new URL(TWILIO_VOICE_TEMPLATE_URL);
  url.searchParams.set("contact_type", contactType);
  return twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN).calls.create({
    to,
    from: TWILIO_PHONE_NUMBER,
    url: url.toString(),
    // Without a public address Twilio cannot report progress, and the log stays at queued.
    ...(APP_BASE_URL?.startsWith("https://") && {
      statusCallback: new URL(`/api/webhooks/twilio-status?call_log_id=${logId}`, APP_BASE_URL).toString(),
      statusCallbackEvent: ["initiated", "ringing", "answered", "completed"],
    }),
  });
}

/** The call has already happened or failed, so a logging problem must not hide that result. */
async function updateLog(id: string, changes: Record<string, string>) {
  const { error } = await supabaseAdmin.from("call_logs").update(changes).eq("id", id);
  if (error) console.error(`[call-followup] could not update call log ${id}:`, error.message);
}

function serverError(message: string) {
  console.error("[call-followup]", message);
  return Response.json({ error: "Could not start the call. Please try again." }, { status: 500 });
}
