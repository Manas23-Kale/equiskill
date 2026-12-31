import "server-only";
import nodemailer from "nodemailer";

// Sends email over SMTP, with Gmail's settings unless others are given. The password and the
// message are never logged, and errors that leave this file hold only codes.

export interface Email {
  subject: string;
  text: string;
  html: string;
}

/** The project's own account. Every automated email comes from it unless SMTP_USER or SMTP_FROM says otherwise. */
const DEFAULT_SENDER = "noreply.equiskill@gmail.com";

/** True once the sender's password is set. Until then the site works without email. */
export const smtpIsOn = () => !!process.env.SMTP_PASS?.trim();

function settings() {
  const user = process.env.SMTP_USER?.trim() || DEFAULT_SENDER;
  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT) || 465;
  // Google shows an app password in four groups, but its spaces are not part of it.
  const typed = process.env.SMTP_PASS ?? "";
  const pass = host === "smtp.gmail.com" ? typed.replace(/\s/g, "") : typed.trim();
  // Accepts "EquiSkill <name@gmail.com>", a bare address, or only a name to show.
  const from = process.env.SMTP_FROM?.trim() || "EquiSkill";
  return { host, port, secure: port === 465 || process.env.SMTP_SECURE === "true", user, pass, from: from.includes("@") ? from : { name: from, address: user } };
}

/** Resolves once the mail server accepts the message. Throws an error that is safe to log otherwise. */
export async function sendEmail(to: string, email: Email): Promise<void> {
  if (!smtpIsOn()) throw new Error("SMTP is not configured.");
  const { host, port, secure, user, pass, from } = settings();
  const transport = nodemailer.createTransport({
    host,
    port,
    secure,
    // Never send the password or a code unencrypted.
    requireTLS: !secure,
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  try {
    // An object, because a plain string could be read as several addresses.
    await transport.sendMail({ from, to: { name: "", address: to }, ...email });
  } catch (error) {
    // The server's own words can quote the address, so keep only its codes.
    const { code, responseCode } = (error ?? {}) as { code?: string; responseCode?: number };
    const hint = code === "EAUTH" ? " Check SMTP_USER and SMTP_PASS. Gmail needs an app password." : "";
    throw new Error(`SMTP failed (${code ?? "unknown"}, ${responseCode ?? "no reply code"}).${hint}`);
  } finally {
    transport.close();
  }
}
