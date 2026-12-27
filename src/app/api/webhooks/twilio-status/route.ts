import twilio from "twilio";
import { advanceCall, isCallStatus } from "@/lib/calls";
import { isUuid } from "@/lib/input";
import { publicUrl } from "@/lib/twilio";

/** Twilio calls this as a call progresses. Only requests signed with our auth token are accepted. */
export async function POST(request: Request) {
  const { pathname, search, searchParams } = new URL(request.url);
  // Twilio signs the public address it called, which can differ from the one seen behind a proxy.
  const signedUrl = publicUrl(pathname + search);
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!authToken || !signedUrl) return new Response("Not configured", { status: 503 });

  const form = await request.formData().catch(() => null);
  const params = Object.fromEntries([...(form ?? [])].map(([key, value]) => [key, String(value)]));
  const signature = request.headers.get("x-twilio-signature") ?? "";
  if (!twilio.validateRequest(authToken, signature, signedUrl, params)) {
    console.warn("[twilio-status] signature rejected: check TWILIO_AUTH_TOKEN and APP_BASE_URL");
    return new Response("Invalid signature", { status: 403 });
  }

  const logId = searchParams.get("call_log_id");
  const { CallSid: sid, CallStatus: status } = params;
  if (!isUuid(logId) || !sid || !status || !isCallStatus(status)) return new Response("Unexpected data", { status: 400 });

  try {
    await advanceCall(logId, sid, status);
  } catch (error) {
    console.error("[twilio-status]", error);
    return new Response("Could not save", { status: 500 });
  }
  return new Response(null, { status: 204 });
}
