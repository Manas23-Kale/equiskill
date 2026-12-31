import "server-only";
import type { Locale } from "@/i18n/locales";
import { welcomeEmail } from "@/lib/emails";
import { sendEmail, smtpIsOn } from "@/lib/mailer";
import { publicUrl } from "@/lib/twilio";

/** This site's address, from settings only: a visitor could forge the one in a request. */
function loginUrl(role: string): string | null {
  const path = `/login?role=${role}`;
  // Vercel sets this one itself.
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return publicUrl(path) ?? (vercel ? `https://${vercel}${path}` : null);
}

/** Never throws: an account must not depend on this email. */
export async function sendWelcome(person: { email: string; name: string; loginId: string; role: "candidate" | "employer" }, locale: Locale): Promise<void> {
  if (!smtpIsOn()) return;
  try {
    await sendEmail(person.email, welcomeEmail({ ...person, loginUrl: loginUrl(person.role) }, locale));
  } catch (error) {
    console.error("[welcome-email]", error instanceof Error ? error.message : "unknown error");
  }
}
