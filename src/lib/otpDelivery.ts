import "server-only";
import twilio from "twilio";

/** Implement this to add another way of sending OTPs, such as an Indian SMS gateway or WhatsApp. */
export interface OtpProvider {
  send(to: string, message: string): Promise<void>;
}

const twilioSms: OtpProvider = {
  async send(to, message) {
    const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_SMS_FROM } = process.env;
    if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_SMS_FROM) throw new Error("Twilio SMS is not configured.");
    await twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN).messages.create({
      to,
      body: message,
      // A Messaging Service ID starts with MG; anything else is a sender number or name.
      ...(TWILIO_SMS_FROM.startsWith("MG") ? { messagingServiceSid: TWILIO_SMS_FROM } : { from: TWILIO_SMS_FROM }),
    });
  },
};

const PROVIDERS: Record<string, OtpProvider> = { twilio: twilioSms };

/** Sends the code by SMS if OTP_SMS_PROVIDER is set. Returns whether the provider accepted it. */
export async function sendOtpSms(phone: string | null, code: string): Promise<boolean> {
  const provider = PROVIDERS[process.env.OTP_SMS_PROVIDER ?? ""];
  if (!provider || !phone || !/^\+91[6-9]\d{9}$/.test(phone)) return false;
  try {
    await provider.send(phone, `${code} is your EquiSkill login code. It expires in 5 minutes. Do not share it.`);
    return true;
  } catch (error) {
    // Provider errors can quote the message, so never log the code with them.
    console.error("[otp] SMS failed:", error instanceof Error ? error.message.replaceAll(code, "******") : "unknown error");
    return false;
  }
}
