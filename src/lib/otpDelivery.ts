import "server-only";
import type { Locale } from "@/i18n/locales";
import { otpEmail, type OtpPurpose } from "@/lib/emails";
import { maskEmail, maskPhone } from "@/lib/format";
import { sendEmail, smtpIsOn, smtpWorks } from "@/lib/mailer";
import { OTP_TTL_SECONDS } from "@/lib/otp";
import { twilioClient } from "@/lib/twilio";

// To add a way of sending codes, write an OtpProvider and list it below under a name. Then set
// OTP_SMS_PROVIDER or OTP_EMAIL_PROVIDER to that name. The login routes and page need no change.

export interface OtpProvider {
  /** Resolves once the provider accepts the message, and throws otherwise. */
  send(to: string, code: string, purpose: OtpPurpose, locale: Locale): Promise<void>;
}

const DEFAULT_TEXT = "{code} is your EquiSkill login code. It expires in 5 minutes. Do not share it.";

const twilioSms: OtpProvider = {
  async send(to, code) {
    const from = process.env.TWILIO_SMS_FROM;
    const client = twilioClient();
    if (!client || !from) throw new Error("Twilio SMS is not configured.");
    // Indian SMS rules (DLT) need the text to match the registered template exactly, so an SMS is always in that language.
    const template = process.env.OTP_SMS_TEXT?.includes("{code}") ? process.env.OTP_SMS_TEXT : DEFAULT_TEXT;
    await client.messages.create({
      to,
      body: template.replace("{code}", code),
      // A Messaging Service ID starts with MG; anything else is a sender number or name.
      ...(from.startsWith("MG") ? { messagingServiceSid: from } : { from }),
    });
  },
};

const smtpEmail: OtpProvider = {
  send: (to, code, purpose, locale) => sendEmail(to, otpEmail(code, purpose, OTP_TTL_SECONDS / 60, locale)),
};

const SMS_PROVIDERS = new Map([["twilio", twilioSms]]);
const EMAIL_PROVIDERS = new Map([["smtp", smtpEmail]]);

const smsProvider = () => SMS_PROVIDERS.get(process.env.OTP_SMS_PROVIDER?.trim() ?? "");
/** Left blank, email is used as soon as an SMTP login is set. */
const emailProvider = () => EMAIL_PROVIDERS.get(process.env.OTP_EMAIL_PROVIDER?.trim() || (smtpIsOn() ? "smtp" : ""));

export const smsIsOn = () => smsProvider() !== undefined;
export const emailOtpIsOn = () => emailProvider() !== undefined;
/** Whether an OTP provider is connected. When it is, every real login needs an OTP as well as a PIN. */
export const otpIsOn = () => smsIsOn() || emailOtpIsOn();

/** False when email is the only way to send a code and the mail server refuses this site. */
export const canDeliver = async () => smsIsOn() || !emailOtpIsOn() || (await smtpWorks());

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
  const sms = smsProvider();
  const mail = emailProvider();
  const channels: OtpChannel[] = [];
  if (sms && phone && /^\+91[6-9]\d{9}$/.test(phone)) {
    channels.push({ name: "sms", to: phone, masked: maskPhone(phone) ?? "", provider: sms });
  }
  if (mail && email) channels.push({ name: "email", to: email, masked: maskEmail(email), provider: mail });
  return channels;
}

/** Tries each channel until one accepts the code. Returns that channel, or null if none did. */
export async function sendOtp(channels: OtpChannel[], code: string, purpose: OtpPurpose, locale: Locale): Promise<OtpChannel | null> {
  for (const channel of channels) {
    try {
      await channel.provider.send(channel.to, code, purpose, locale);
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
