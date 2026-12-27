import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { twilioClient } from "@/lib/twilio";

const IN_ORDER = ["queued", "initiated", "ringing", "in-progress"];
const FINAL = ["completed", "busy", "no-answer", "failed", "canceled"];
const MAX_CHECKED = 20;

export const isCallStatus = (status: string) => IN_ORDER.includes(status) || FINAL.includes(status);

/** Updates can arrive late or out of order, so a call only ever moves forward, and a final status stays. */
export async function advanceCall(logId: string, sid: string, status: string): Promise<void> {
  const position = IN_ORDER.indexOf(status);
  const earlier = position === -1 ? IN_ORDER : IN_ORDER.slice(0, position);
  const { error } = await supabaseAdmin
    .from("call_logs")
    .update({ status, twilio_call_sid: sid })
    .eq("id", logId)
    .in("status", earlier)
    .or(`twilio_call_sid.is.null,twilio_call_sid.eq."${sid.replace(/[^A-Za-z0-9]/g, "")}"`);
  if (error) throw new Error(`call status: ${error.message}`);
}

/** Asks Twilio about calls that have not finished, in case a webhook was missed. Returns how many it could not check. */
export async function syncCalls(): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from("call_logs")
    .select("id, twilio_call_sid")
    .in("status", IN_ORDER)
    .not("twilio_call_sid", "is", null)
    .order("created_at", { ascending: false })
    .limit(MAX_CHECKED);
  if (error) throw new Error(`call logs: ${error.message}`);

  const client = twilioClient();
  if (!client) return data.length;
  const results = await Promise.allSettled(
    data.map(async (log) => {
      const call = await client.calls(log.twilio_call_sid).fetch();
      await advanceCall(log.id, log.twilio_call_sid, call.status);
    }),
  );
  const failures = results.filter((result) => result.status === "rejected");
  for (const { reason } of failures) console.error("[calls] sync:", reason instanceof Error ? reason.message : reason);
  return failures.length;
}
