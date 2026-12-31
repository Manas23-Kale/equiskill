"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CodeInput } from "@/components/CodeInput";
import { ConsentChoices } from "@/components/ConsentChoices";
import { RegistrationFields, SelectField, TextField } from "@/components/fields";
import { Notice } from "@/components/ui";
import { sendJson } from "@/lib/api";
import { EMPLOYMENT_LABELS, GRADUATE_LABELS, QUALIFICATIONS, SECTORS, STATES } from "@/lib/reference";

type Role = "candidate" | "employer";
type Values = Record<string, FormDataEntryValue | boolean>;

interface EmailCheck {
  values: Values;
  sentTo: string;
  resendAt: number;
  expiresAt: number;
}

const same = (values: readonly string[]) => values.map((value): [string, string] => [value, value]);
const MOBILE = { type: "tel", inputMode: "numeric", pattern: "[6-9][0-9]{9}", maxLength: 10, title: "A 10-digit Indian mobile number" } as const;

const PIN = { type: "password", inputMode: "numeric", autoComplete: "new-password", pattern: "[0-9]{6}", maxLength: 6, title: "6 digits", required: true } as const;

export function RegisterForm({ initialRole, demo }: { initialRole: Role; demo: boolean }) {
  const [role, setRole] = useState<Role>(initialRole);
  const [consents, setConsents] = useState({ visible_to_employers: false, share_contact: false, share_certificates: false, job_alerts: false, consent_followup: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loginId, setLoginId] = useState<string | null>(null);
  // Set while the email address is being confirmed. The form stays on the page, hidden, so nothing typed is lost.
  const [check, setCheck] = useState<EmailCheck | null>(null);
  const [showCheck, setShowCheck] = useState(false);
  const done = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (loginId) done.current?.focus();
  }, [loginId]);

  async function send(values: Values, code?: string) {
    setBusy(true);
    setError(null);
    const { ok, body } = await sendJson("/api/auth/register", "POST", { ...values, ...(code && { otp_code: code }) });
    setBusy(false);
    if (!ok) {
      setError(body.attempts_remaining === undefined ? body.error : `${body.error} Attempts remaining: ${body.attempts_remaining}.`);
    } else if (body.otp_required) {
      setCheck({ values, sentTo: body.email_sent_to, resendAt: Date.now() + body.resend_after * 1000, expiresAt: Date.now() + body.expires_in * 1000 });
      setShowCheck(true);
    } else {
      setLoginId(body.login_id);
    }
  }

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (values.pin !== values.confirm_pin) {
      setError("The two PINs are not the same.");
      return;
    }
    const account: Values = { ...values, ...consents, role, consent_terms: values.consent_terms === "on" };
    // The code sent earlier still works for the same address, and another cannot be sent within a minute.
    if (check && check.values.email === account.email && Date.now() < check.expiresAt) {
      setError(null);
      setCheck({ ...check, values: account });
      setShowCheck(true);
      return;
    }
    await send(account);
  }

  if (loginId) {
    return (
      <div className="max-w-2xl space-y-4 border-2 border-link p-5">
        <h2 ref={done} tabIndex={-1} className="text-lg font-bold outline-none">You are registered</h2>
        <p>Your registration ID is <strong className="font-mono">{loginId}</strong>. Keep a note of it. You can log in with this ID or your mobile number, and the PIN you chose.</p>
        {check && <p>We are also emailing this ID to <strong className="break-all">{check.sentTo}</strong> (check spam/promotions if not in inbox).</p>}
        <Notice tone="warn" title={role === "employer" ? "Pending verification" : "Unverified account"}>
          <p>
            {role === "employer"
              ? "Next, log in and upload your legal documents under Company verification. You can publish jobs and courses, and search for candidates, once a reviewer approves your company."
              : "Your record is marked as unverified until a reviewer checks it."}
          </p>
        </Notice>
        <Link href={`/login?role=${role}`} className="btn">Log in</Link>
      </div>
    );
  }

  return (
    <>
      {showCheck && check && (
        <ConfirmEmail check={check} busy={busy} error={error} onSend={(code) => send(check.values, code)} onBack={() => { setError(null); setShowCheck(false); }} />
      )}
      <form onSubmit={register} hidden={showCheck} className="max-w-4xl space-y-5 border border-line p-4">
        <fieldset>
          <legend className="text-sm font-semibold">I am registering as</legend>
          <div className="flex flex-wrap gap-x-6">
            {(["candidate", "employer"] as const).map((value) => (
              <label key={value} className="flex min-h-9 items-center gap-2 text-sm">
                <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} />
                {value === "candidate" ? "Learner / Candidate" : "Employer"}
              </label>
            ))}
          </div>
          <p className="text-sm text-muted">Reviewer accounts are created by the project team.</p>
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label={role === "employer" ? "Contact person" : "Full name"} name="full_name" autoComplete="name" minLength={2} maxLength={100} required />
          <TextField label="Email" name="email" type="email" autoComplete="email" maxLength={120} required />
          <TextField label="Mobile number (+91)" name="primary_phone" autoComplete="tel-national" {...MOBILE} required />
          <TextField label="Secondary contact number (+91, optional)" name="secondary_phone" autoComplete="off" {...MOBILE} />
          {role === "employer" && <TextField label="Company name" name="company_name" autoComplete="organization" minLength={2} maxLength={120} required />}
          {role === "employer" && <RegistrationFields />}
          <SelectField label="State or UT" name="state" options={Object.entries(STATES)} required />
          <TextField label="District" name="district" minLength={2} maxLength={60} required />
          <SelectField label="Sector" name="sector" options={same(SECTORS)} required />
          {role === "candidate" && (
            <>
              <TextField label="Training provider" name="training_provider" minLength={2} maxLength={120} required />
              <SelectField label="Highest qualification" name="qualification" options={same(QUALIFICATIONS)} required />
              <SelectField label="Training status" name="graduate_status" options={Object.entries(GRADUATE_LABELS)} required />
              <SelectField label="Employment status" name="employment_status" options={Object.entries(EMPLOYMENT_LABELS)} required />
            </>
          )}
        </div>
        <fieldset className="border border-line p-3">
          <legend className="px-1 text-sm font-semibold">Choose a login PIN</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="6-digit PIN" name="pin" {...PIN} />
            <TextField label="Type the PIN again" name="confirm_pin" {...PIN} />
          </div>
          <p className="mt-2 text-sm text-muted">
            You need this every time you log in. Do not use repeated digits, digits in order or a PIN from your bank. We cannot see it.
          </p>
        </fieldset>
        <p className="text-sm text-muted">Give a secondary number only if that person agrees to be contacted.</p>

        {role === "candidate" &&
          (demo ? (
            <ConsentChoices value={consents} onChange={setConsents} />
          ) : (
            <p className="text-sm">
              Employers cannot find you and we will not call you unless you agree. You can choose this after you log in, under Skills and
              certificates.
            </p>
          ))}

        <div className="flex items-start gap-2 text-sm">
          <input id="consent-terms" name="consent_terms" type="checkbox" className="mt-1 size-4 shrink-0" required />
          <label htmlFor="consent-terms">
            I agree to the <Link href="/policies#terms" target="_blank" className="link">terms of use</Link> and{" "}
            <Link href="/policies#privacy" target="_blank" className="link">privacy notes</Link> (open in a new tab)
            {demo && ", and I understand this is a demonstration"}.
          </label>
        </div>
        {error && !showCheck && <div role="alert"><Notice tone="bad"><p>{error}</p></Notice></div>}
        <button type="submit" className="btn" disabled={busy}>{busy ? "Please wait" : "Register"}</button>
      </form>
    </>
  );
}

const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - Date.now()) / 1000));

function ConfirmEmail(props: { check: EmailCheck; busy: boolean; error: string | null; onSend: (code?: string) => void; onBack: () => void }) {
  const { check, busy, error, onSend, onBack } = props;
  const [code, setCode] = useState("");
  const [resendIn, setResendIn] = useState(() => secondsUntil(check.resendAt));
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    const timer = setInterval(() => setResendIn(secondsUntil(check.resendAt)), 1000);
    return () => clearInterval(timer);
  }, [check.resendAt]);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSend(code);
      }}
      className="max-w-md space-y-4 border border-line p-4"
    >
      <h2 ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">Confirm your email</h2>
      <p className="text-sm" role="status">
        OTP sent to <strong className="break-all">{check.sentTo}</strong> (check spam/promotions if not in inbox). It works for 5 minutes. Your account is
        created once you enter it.
      </p>
      <CodeInput id="email-otp" label="6-digit OTP" autoComplete="one-time-code" value={code} onValue={setCode} invalid={!!error} />
      {error && <div role="alert"><Notice tone="bad"><p>{error}</p></Notice></div>}
      <button type="submit" className="btn-accent w-full" disabled={busy}>{busy ? "Please wait" : "Confirm and register"}</button>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-outline" disabled={busy || resendIn > 0} onClick={() => { setCode(""); onSend(); }}>
          {resendIn > 0 ? `Resend OTP in ${resendIn} s` : "Resend OTP"}
        </button>
        <button type="button" className="btn-outline" disabled={busy} onClick={onBack}>Change details</button>
      </div>
    </form>
  );
}
