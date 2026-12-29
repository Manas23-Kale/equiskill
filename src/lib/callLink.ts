import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { publicUrl } from "@/lib/twilio";

// The address Twilio reads a call's words from. It is signed with our own secret, because Twilio
// trial accounts are reported to send requests without Twilio's signature. It holds no message or number.

function sign(logId: string): Buffer {
  const secret = process.env.OTP_HASH_SECRET;
  if (!secret) throw new Error("OTP_HASH_SECRET must be set.");
  return createHmac("sha256", secret).update(`call-voice:${logId}`).digest();
}

/** Null unless APP_BASE_URL is set. */
export const voiceUrl = (logId: string) =>
  publicUrl(`/api/webhooks/twilio-voice?id=${logId}&sig=${sign(logId).toString("base64url")}`);

export function voiceSignatureMatches(logId: string, signature: string | null): boolean {
  const expected = sign(logId);
  const actual = Buffer.from(signature ?? "", "base64url");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
