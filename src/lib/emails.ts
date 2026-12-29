import type { Email } from "./mailer";

// The words of every email. Nothing here sends anything.

export type OtpPurpose = "login" | "reset" | "register";

const FOOTER = "EquiSkill is a student project. It is not an official government website, and is not connected to Skill India Digital Hub.";

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);

/** Tables and inline styles, because mail apps ignore most other CSS. */
const layout = (body: string) => `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:16px;background:#f3f5f9;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #8a92a3">
<tr><td style="background:#0b2a5b;color:#ffffff;padding:16px 24px;font-size:22px;font-weight:bold;border-bottom:4px solid #f58220">EquiSkill</td></tr>
<tr><td style="padding:24px">${body}</td></tr>
<tr><td style="background:#f3f5f9;color:#4a5160;padding:16px 24px;font-size:13px;border-top:1px solid #8a92a3">${FOOTER}</td></tr>
</table>
</body>
</html>`;

const paragraph = (text: string) => `<p style="margin:0 0 16px">${escapeHtml(text)}</p>`;
const box = (label: string, value: string) =>
  `<p style="margin:0 0 16px;padding:12px;border:2px solid #0b4aa2;text-align:center">${escapeHtml(label)}<br><strong style="font-size:26px;letter-spacing:3px">${escapeHtml(value)}</strong></p>`;

const OTP_TEXT: Record<OtpPurpose, { subject: string; intro: string }> = {
  login: { subject: "Your EquiSkill login OTP", intro: "Use this OTP to log in to EquiSkill." },
  reset: { subject: "Your EquiSkill PIN reset OTP", intro: "Use this OTP to set a new EquiSkill login PIN." },
  register: { subject: "Confirm your email for EquiSkill", intro: "Use this OTP to confirm your email and finish registering with EquiSkill." },
};

export function otpEmail(code: string, purpose: OtpPurpose, minutes: number): Email {
  const { subject, intro } = OTP_TEXT[purpose];
  const expiry = `It expires in ${minutes} minutes. Do not share it with anyone. EquiSkill never asks for it by phone or message.`;
  const ignore = "If you did not ask for this, ignore this email.";
  return {
    subject,
    text: [intro, `OTP: ${code}`, expiry, ignore, `--\n${FOOTER}`].join("\n\n"),
    html: layout(paragraph(intro) + box("OTP", code) + paragraph(expiry) + paragraph(ignore)),
  };
}

const NEXT_STEPS = {
  candidate: [
    "Log in with your registration ID or mobile number, and the 6-digit PIN you chose. If you forget the PIN, you can set a new one on the login page.",
    "Complete your profile and add your skills and certificates.",
    "Turn on job alerts to see new jobs that suit you.",
    "Look at your job matches, and at courses for skills you do not have yet.",
  ],
  employer: [
    "Log in with your registration ID or mobile number, and the 6-digit PIN you chose.",
    "Open Company verification and upload your legal documents.",
    "Wait for a reviewer to approve your company.",
    "Once approved, post jobs and courses, and search for candidates.",
  ],
};

export function welcomeEmail(person: { name: string; loginId: string; role: "candidate" | "employer"; loginUrl: string | null }): Email {
  const { name, loginId, role, loginUrl } = person;
  const hello = `Dear ${name},`;
  const intro = `Welcome to EquiSkill. You are registered as ${role === "candidate" ? "a candidate" : "an employer"}.`;
  const idLabel = "Your registration ID";
  const idHelp = "Keep this ID. Enter it wherever EquiSkill asks for a SIDH ID. It works only on EquiSkill, not on the government's Skill India Digital Hub.";
  const steps = NEXT_STEPS[role];
  const safety = "Never share your PIN or an OTP. EquiSkill never asks for them by email or phone.";
  return {
    subject: "Welcome to EquiSkill",
    text: [
      hello, intro, `${idLabel}: ${loginId}`, idHelp, `What to do next:\n${steps.map((step, i) => `${i + 1}. ${step}`).join("\n")}`,
      ...(loginUrl ? [`Log in: ${loginUrl}`] : []), safety, `--\n${FOOTER}`,
    ].join("\n\n"),
    html: layout(
      paragraph(hello) + paragraph(intro) + box(idLabel, loginId) + paragraph(idHelp) +
      `<h1 style="margin:0 0 8px;font-size:18px">What to do next</h1><ol style="margin:0 0 16px;padding-left:24px">${steps.map((step) => `<li style="margin-bottom:6px">${escapeHtml(step)}</li>`).join("")}</ol>` +
      (loginUrl ? `<p style="margin:0 0 16px"><a href="${escapeHtml(loginUrl)}" style="display:inline-block;background:#f58220;color:#14213d;padding:12px 24px;font-weight:bold;text-decoration:none">Log in to EquiSkill</a></p>` : "") +
      paragraph(safety),
    ),
  };
}
