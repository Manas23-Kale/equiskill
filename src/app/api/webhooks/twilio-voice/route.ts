import { voiceSignatureMatches } from "@/lib/callLink";
import { callTwiml, readCallNotes } from "@/lib/callScripts";
import { isUuid } from "@/lib/input";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Twilio reads this once, as the call is answered. A link found later is useless.
const VALID_MS = 60 * 60 * 1000;

/** Gives Twilio the words of one call, taken from the call log, so the log always shows what was played. */
async function voice(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const logId = searchParams.get("id");
  if (!isUuid(logId) || !voiceSignatureMatches(logId, searchParams.get("sig"))) {
    console.warn("[twilio-voice] refused: the address is not signed by this site");
    return new Response("Invalid signature", { status: 403 });
  }

  const { data, error } = await supabaseAdmin.from("call_logs").select("notes, created_at").eq("id", logId).maybeSingle();
  if (error) {
    console.error("[twilio-voice]", error.message);
    return new Response("Could not read the message", { status: 500 });
  }
  const script = data && Date.now() - new Date(data.created_at).getTime() < VALID_MS ? readCallNotes(data.notes) : null;
  if (!script) return new Response("No message", { status: 404 });
  return new Response(callTwiml(script.message, script.language), {
    headers: { "Content-Type": "text/xml; charset=utf-8", "Cache-Control": "no-store" },
  });
}

// Twilio uses POST unless told otherwise. A trial account may fetch the address in its own way.
export async function GET(request: Request) {
  return voice(request);
}

export async function POST(request: Request) {
  return voice(request);
}
