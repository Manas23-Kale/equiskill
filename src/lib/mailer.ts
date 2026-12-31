import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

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

/**
 * One line per email that was, or was not, handed over. It holds these four facts only: never an address, a code or a setting.
 * hasHostPortSecure is false when Gmail's defaults fill in for one of the three, which is fine for a Gmail account.
 */
export function logDelivery(providerAccepted: boolean, errorCode: string | null = null) {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE } = process.env;
  const hasHostPortSecure = [SMTP_HOST, SMTP_PORT, SMTP_SECURE].every((value) => !!value?.trim());
  const line = `[email-delivery] ${JSON.stringify({ smtpConfigured: smtpIsOn(), hasHostPortSecure, providerAccepted, errorCode })}`;
  if (providerAccepted) console.log(line);
  else console.warn(line);
}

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
  // An object, because a plain string could be read as several addresses.
  await connect((transport, from) => transport.sendMail({ from, to: { name: "", address: to }, ...email }));
  logDelivery(true);
}

/** Whether the mail server lets this site log in. Sends nothing. */
export async function smtpWorks(): Promise<boolean> {
  try {
    await connect((transport) => transport.verify());
    return true;
  } catch {
    // Already logged by connect.
    return false;
  }
}

type Settings = ReturnType<typeof settings>;

async function connect(run: (transport: Transporter, from: Settings["from"]) => Promise<unknown>): Promise<void> {
  if (!smtpIsOn()) {
    logDelivery(false, "SMTP_NOT_CONFIGURED");
    throw new Error("SMTP is not configured.");
  }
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
    await run(transport, from);
  } catch (error) {
    // The server's own words can quote the address, so keep only its codes.
    const { code, responseCode } = (error ?? {}) as { code?: string; responseCode?: number };
    logDelivery(false, [code ?? "UNKNOWN", responseCode].filter(Boolean).join("_"));
    const hint = code === "EAUTH" ? " Check SMTP_USER and SMTP_PASS. Gmail needs an app password." : "";
    throw new Error(`SMTP failed (${code ?? "unknown"}, ${responseCode ?? "no reply code"}).${hint}`);
  } finally {
    transport.close();
  }
}
