import "server-only";
import { maskEmail, maskPhone } from "@/lib/format";
import { twilioClient } from "@/lib/twilio";

// To add a way of sending codes, write an OtpProvider and list it below under a name. Then set
// OTP_SMS_PROVIDER or OTP_EMAIL_PROVIDER to that name. The login routes and page need no change.

export interface OtpProvider {
  /** Resolves once the provider accepts the message, and throws otherwise. */
  send(to: string, message: string): Promise<void>;
}

const twilioSms: OtpProvider = {
  async send(to, message) {
    const from = process.env.TWILIO_SMS_FROM;
    const client = twilioClient();
    if (!client || !from) throw new Error("Twilio SMS is not configured.");
    await client.messages.create({
      to,
      body: message,
      // A Messaging Service ID starts with MG; anything else is a sender number or name.
      ...(from.startsWith("MG") ? { messagingServiceSid: from } : { from }),
    });
  },
};

const SMS_PROVIDERS: Record<string, OtpProvider> = { twilio: twilioSms };
// No email service is connected yet.
const EMAIL_PROVIDERS: Record<string, OtpProvider> = {};

/** Whether an OTP provider is connected. When it is, every real login needs an OTP as well as a PIN. */
export const otpIsOn = () =>
  Object.hasOwn(SMS_PROVIDERS, process.env.OTP_SMS_PROVIDER ?? "") || Object.hasOwn(EMAIL_PROVIDERS, process.env.OTP_EMAIL_PROVIDER ?? "");

const DEFAULT_TEXT = "{code} is your EquiSkill login code. It expires in 5 minutes. Do not share it.";

interface Recipient {
  primary_phone: string | null;
  email: string;
}

export interface OtpChannel {
  name: "sms" | "email";
  to: string;
  masked: string;
  provider: OtpProvider;
}

/** The ways this person can receive a code now, in the order to try them. */
export function otpChannels({ primary_phone: phone, email }: Recipient): OtpChannel[] {
  const sms = SMS_PROVIDERS[process.env.OTP_SMS_PROVIDER ?? ""];
  const mail = EMAIL_PROVIDERS[process.env.OTP_EMAIL_PROVIDER ?? ""];
  const channels: OtpChannel[] = [];
  if (sms && phone && /^\+91[6-9]\d{9}$/.test(phone)) {
    channels.push({ name: "sms", to: phone, masked: maskPhone(phone) ?? "", provider: sms });
  }
  if (mail) channels.push({ name: "email", to: email, masked: maskEmail(email), provider: mail });
  return channels;
}

/** Tries each channel until one accepts the code. Returns that channel, or null if none did. */
export async function sendOtp(channels: OtpChannel[], code: string): Promise<OtpChannel | null> {
  // Indian SMS rules (DLT) need the text to match the registered template exactly.
  const template = process.env.OTP_SMS_TEXT?.includes("{code}") ? process.env.OTP_SMS_TEXT : DEFAULT_TEXT;
  for (const channel of channels) {
    try {
      await channel.provider.send(channel.to, (channel.name === "sms" ? template : DEFAULT_TEXT).replace("{code}", code));
      return channel;
    } catch (error) {
      // Provider errors can quote the message or the number, so long digit runs are never logged.
      const reason = error instanceof Error ? error.message : "unknown error";
      const providerCode = (error as { code?: unknown } | null)?.code ?? "none";
      console.error(`[otp] ${channel.name} failed (provider code ${providerCode}):`, reason.replace(/\d{6,}/g, "******"));
    }
  }
  return null;
}
