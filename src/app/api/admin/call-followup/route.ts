import { denyUnlessRole, getSession } from "@/lib/auth";
import { voiceUrl } from "@/lib/callLink";
import {
  callNotes, callTwiml, cleanMessage, defaultMessage, isCallLanguage, MAX_CALL_MESSAGE, SECONDARY_MESSAGES,
} from "@/lib/callScripts";
import { isMissingSchema } from "@/lib/database";
import { demoIsOn, isDemoId } from "@/lib/demo";
import { takeLimits, tooManyRequests } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { publicUrl, twilioClient } from "@/lib/twilio";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const INDIAN_MOBILE = /^\+91[6-9]\d{9}$/;
// Seeded numbers: +91 followed by 0 can never connect.
const PLACEHOLDER_PHONE = /^\+910\d{9}$/;
// Limits the bill, and nuisance calls while the demo reviewer login is open.
const MAX_LIVE_CALLS_PER_HOUR = 60;

interface OutcomeWithPhones {
  profile_id: string;
  profile: { sidh_id: string; full_name: string | null; primary_phone: string | null; secondary_phone: string | null };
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
  const language = body.language ?? "en-IN";
  if (!isCallLanguage(language)) return Response.json({ error: "language must be en-IN or hi-IN." }, { status: 400 });
  if (body.message != null && typeof body.message !== "string") {
    return Response.json({ error: "message must be text." }, { status: 400 });
  }
  const custom = cleanMessage(body.message ?? "");
  if (custom.length > MAX_CALL_MESSAGE) {
    return Response.json({ error: `The message can have at most ${MAX_CALL_MESSAGE} characters.` }, { status: 400 });
  }
  if (custom && contactType === "secondary") {
    // Refused rather than ignored, so nobody believes that their own words were read out.
    return Response.json({ error: "A secondary contact always hears the standard message, to protect the candidate's privacy." }, { status: 400 });
  }
  let overridePhone: string | null = null;
  if (body.override_phone) {
    // An override number has given no consent, so it is a tool for demonstrations only.
    if (!demoIsOn()) return Response.json({ error: "Only numbers on record can be called." }, { status: 403 });
    overridePhone = String(body.override_phone).replace(/[\s-]/g, "");
    if (!INDIAN_MOBILE.test(overridePhone)) {
      return Response.json({ error: "override_phone must be +91 and a 10-digit mobile number." }, { status: 400 });
    }
  }

  const { data: outcome, error: outcomeError } = await supabaseAdmin
    .from("candidate_outcomes")
    .select("profile_id, profile:profiles!candidate_outcomes_profile_id_fkey!inner(sidh_id, full_name, primary_phone, secondary_phone)")
    .eq("id", outcomeId)
    .maybeSingle()
    .overrideTypes<OutcomeWithPhones, { merge: false }>();
  if (outcomeError) return serverError(outcomeError.message);
  if (!outcome) return Response.json({ error: "Candidate outcome not found." }, { status: 404 });

  // Calling a number on record needs consent. Seeded sample people may have no choice recorded.
  if (!overridePhone) {
    const consent = await supabaseAdmin
      .from("candidate_profiles")
      .select("consent_followup")
      .eq("profile_id", outcome.profile_id)
      .maybeSingle();
    if (consent.error && !isMissingSchema(consent.error)) return serverError(consent.error.message);
    const agreed = consent.data?.consent_followup ?? isDemoId(outcome.profile.sidh_id);
    if (!agreed) {
      return Response.json({ error: "This candidate has not agreed to follow-up calls." }, { status: 409 });
    }
  }

  const targetPhone = overridePhone ?? outcome.profile[`${contactType}_phone`];
  if (!targetPhone) {
    return Response.json({ error: `No ${contactType} phone number is on record.` }, { status: 422 });
  }
  const isPlaceholder = PLACEHOLDER_PHONE.test(targetPhone);
  if (!isPlaceholder && !INDIAN_MOBILE.test(targetPhone)) {
    return Response.json({ error: `The ${contactType} phone number on record is not callable.` }, { status: 422 });
  }
  // Anyone can use the demo reviewer login, so it must never ring a real phone. Nor may a sample person.
  const isDemoCall = demoIsOn() && (isDemoId(outcome.profile.sidh_id) || isDemoId((await getSession())?.sidh_id ?? ""));
  const simulated = isDemoCall || isPlaceholder;

  if (!simulated) {
    try {
      const wait = await takeLimits([{ key: "live-calls", max: MAX_LIVE_CALLS_PER_HOUR, seconds: 60 * 60 }]);
      if (wait) return tooManyRequests(wait);
    } catch (error) {
      return serverError((error as Error).message);
    }
  }

  const { full_name: name, sidh_id: sidhId } = outcome.profile;
  const message = contactType === "secondary" ? SECONDARY_MESSAGES[language] : custom || defaultMessage({ name, sidhId }, language);
  const what = simulated
    ? "SIMULATED: demo record, no call was placed."
    : overridePhone
      ? "Live call to an override number."
      : "Live call to the number on record.";

  // Log before dialling, so no call can go unrecorded. Twilio then reads the message from this log.
  const { data: log, error: logError } = await supabaseAdmin
    .from("call_logs")
    .insert({
      candidate_outcome_id: outcomeId,
      target_phone: targetPhone,
      contact_type: contactType,
      status: simulated ? "completed" : "queued",
      notes: callNotes(what, message, language),
    })
    .select("id, status")
    .single();
  if (logError) return serverError(logError.message);
  if (simulated) {
    return Response.json({ success: true, simulated: true, call_log_id: log.id, status: log.status });
  }

  let call: { sid: string; status: string };
  try {
    call = await placeCall(targetPhone, callTwiml(message, language), log.id);
  } catch (error) {
    logTwilioError(error, voiceUrl(log.id) ? "To, From, Url" : "To, From, Twiml");
    const code = (error as TwilioError | null)?.code;
    const reason = `${error instanceof Error ? error.message : "Unknown error"}${code ? ` (Twilio code ${code})` : ""}`;
    await updateLog(log.id, { status: "failed", notes: callNotes(`Call failed: ${reason}`, message, language) });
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

interface TwilioError {
  message?: string;
  status?: number;
  code?: number;
  moreInfo?: string;
  details?: unknown;
}

/**
 * Sends only what a Twilio trial account accepts: To, From, Url and StatusCallback. Trials refuse Twiml,
 * StatusCallbackEvent and StatusCallbackMethod. Twilio then reports only the end of the call, and
 * "Refresh call log" asks for the steps before that.
 */
async function placeCall(to: string, twiml: string, logId: string) {
  const from = process.env.TWILIO_PHONE_NUMBER;
  const client = twilioClient();
  if (!client || !from) throw new Error("Twilio is not configured.");
  const url = voiceUrl(logId);
  // Without a public address Twilio cannot fetch the words, so send them along. Only upgraded accounts allow that.
  const basic = { to, from, ...(url ? { url } : { twiml }) };
  const statusCallback = publicUrl(`/api/webhooks/twilio-status?call_log_id=${logId}`);
  if (!statusCallback) return client.calls.create(basic);
  try {
    return await client.calls.create({ ...basic, statusCallback });
  } catch (error) {
    // Some trials are reported to refuse StatusCallback too. A refused request rings no phone, so trying again is safe.
    const { status, message } = error as TwilioError;
    if (status !== 400 || !/disallowed parameter/i.test(message ?? "")) throw error;
    logTwilioError(error, "To, From, Url, StatusCallback; trying again without StatusCallback");
    return client.calls.create(basic);
  }
}

/** Everything Twilio says about a failure, except phone numbers. */
function logTwilioError(error: unknown, sent: string) {
  const { message, status, code, moreInfo, details } = (error ?? {}) as TwilioError;
  const text = JSON.stringify({ message, code, more_info: moreInfo, http_status: status, details, sent });
  console.error("[call-followup] Twilio:", text.replace(/\+?\d{10,}/g, "(number)"));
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
