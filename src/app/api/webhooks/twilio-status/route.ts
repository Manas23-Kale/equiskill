import twilio from "twilio";
import { isUuid } from "@/lib/input";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const IN_ORDER = ["queued", "initiated", "ringing", "in-progress"];
const FINAL = ["completed", "busy", "no-answer", "failed", "canceled"];

/** Twilio calls this as a call progresses. Only requests signed with our auth token are accepted. */
export async function POST(request: Request) {
  const { TWILIO_AUTH_TOKEN, APP_BASE_URL } = process.env;
  if (!TWILIO_AUTH_TOKEN || !APP_BASE_URL) return new Response("Not configured", { status: 503 });

  const { pathname, search, searchParams } = new URL(request.url);
  const form = await request.formData().catch(() => null);
  const params = Object.fromEntries([...(form ?? [])].map(([key, value]) => [key, String(value)]));
  // Twilio signs the public address it called, which can differ from the one seen behind a proxy.
  const signedUrl = new URL(pathname + search, APP_BASE_URL).toString();
  const signature = request.headers.get("x-twilio-signature") ?? "";
  if (!twilio.validateRequest(TWILIO_AUTH_TOKEN, signature, signedUrl, params)) {
    return new Response("Invalid signature", { status: 403 });
  }

  const logId = searchParams.get("call_log_id");
  const { CallSid: sid, CallStatus: status } = params;
  const position = IN_ORDER.indexOf(status);
  if (!isUuid(logId) || !sid || (position === -1 && !FINAL.includes(status))) {
    return new Response("Unexpected data", { status: 400 });
  }

  // Updates can arrive late or out of order, so a call only ever moves forward.
  const earlier = position === -1 ? IN_ORDER : IN_ORDER.slice(0, position);
  const { error } = await supabaseAdmin
    .from("call_logs")
    .update({ status, twilio_call_sid: sid })
    .eq("id", logId)
    .in("status", earlier)
    .or(`twilio_call_sid.is.null,twilio_call_sid.eq."${sid.replace(/[^A-Za-z0-9]/g, "")}"`);
  if (error) {
    console.error("[twilio-status]", error.message);
    return new Response("Could not save", { status: 500 });
  }
  return new Response(null, { status: 204 });
}
