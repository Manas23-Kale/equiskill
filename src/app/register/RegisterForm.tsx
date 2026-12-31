"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CodeInput } from "@/components/CodeInput";
import { ConsentChoices } from "@/components/ConsentChoices";
import { RegistrationFields, SelectField, TextField } from "@/components/fields";
import { TermsConsent } from "@/components/TermsConsent";
import { Notice } from "@/components/ui";
import { T, useLocale } from "@/i18n/LocaleContext";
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

const MOBILE = { type: "tel", inputMode: "numeric", pattern: "[6-9][0-9]{9}", maxLength: 10 } as const;

const PIN = { type: "password", inputMode: "numeric", autoComplete: "new-password", pattern: "[0-9]{6}", maxLength: 6, required: true } as const;

export function RegisterForm({ initialRole, demo }: { initialRole: Role; demo: boolean }) {
  const { locale, t, option } = useLocale();
  const same = (values: readonly string[]) => values.map((value): [string, string] => [value, option(value)]);
  const coded = (labels: Record<string, string>) => Object.entries(labels).map(([code, label]): [string, string] => [code, option(label)]);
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
    const { ok, body } = await sendJson("/api/auth/register", "POST", { ...values, locale, ...(code && { otp_code: code }) }, t("offline"));
    setBusy(false);
    if (!ok) {
      setError(body.attempts_remaining === undefined ? body.error : `${body.error} ${t("attemptsLeft", { n: body.attempts_remaining })}`);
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
      setError(t("pin.different"));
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
        <h2 ref={done} tabIndex={-1} className="text-lg font-bold outline-none">{t("reg.done")}</h2>
        <p><T k="reg.doneText" values={{ id: <strong className="font-mono">{loginId}</strong> }} /></p>
        {check && <p><T k="reg.doneEmail" values={{ email: <strong className="break-all">{check.sentTo}</strong> }} /></p>}
        <Notice tone="warn" title={t(role === "employer" ? "reg.pending" : "reg.unverified")}>
          <p>{t(role === "employer" ? "reg.pendingText" : "reg.unverifiedText")}</p>
        </Notice>
        <Link href={`/login?role=${role}`} className="btn">{t("logIn")}</Link>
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
          <legend className="text-sm font-semibold">{t("reg.as")}</legend>
          <div className="flex flex-wrap gap-x-6">
            {(["candidate", "employer"] as const).map((value) => (
              <label key={value} className="flex min-h-9 items-center gap-2 text-sm">
                <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} />
                {t(value === "candidate" ? "role.candidate" : "role.employer")}
              </label>
            ))}
          </div>
          <p className="text-sm text-muted">{t("reg.reviewers")}</p>
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label={t(role === "employer" ? "reg.contactPerson" : "reg.fullName")} name="full_name" autoComplete="name" minLength={2} maxLength={100} required />
          <TextField label={t("reg.email")} name="email" type="email" autoComplete="email" maxLength={120} required />
          <TextField label={t("reg.mobile")} name="primary_phone" autoComplete="tel-national" {...MOBILE} title={t("reg.mobileTitle")} required />
          <TextField label={t("reg.secondary")} name="secondary_phone" autoComplete="off" {...MOBILE} title={t("reg.mobileTitle")} />
          {role === "employer" && <TextField label={t("reg.company")} name="company_name" autoComplete="organization" minLength={2} maxLength={120} required />}
          {role === "employer" && <RegistrationFields />}
          <SelectField label={t("field.state")} name="state" options={coded(STATES)} required />
          <TextField label={t("field.district")} name="district" minLength={2} maxLength={60} required />
          <SelectField label={t("field.sector")} name="sector" options={same(SECTORS)} required />
          {role === "candidate" && (
            <>
              <TextField label={t("reg.provider")} name="training_provider" minLength={2} maxLength={120} required />
              <SelectField label={t("reg.qualification")} name="qualification" options={same(QUALIFICATIONS)} required />
              <SelectField label={t("reg.training")} name="graduate_status" options={coded(GRADUATE_LABELS)} required />
              <SelectField label={t("reg.employment")} name="employment_status" options={coded(EMPLOYMENT_LABELS)} required />
            </>
          )}
        </div>
        <fieldset className="border border-line p-3">
          <legend className="px-1 text-sm font-semibold">{t("reg.choosePin")}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label={t("field.pin")} name="pin" {...PIN} title={t("field.sixDigits")} />
            <TextField label={t("reg.repeatPin")} name="confirm_pin" {...PIN} title={t("field.sixDigits")} />
          </div>
          <p className="mt-2 text-sm text-muted">
            {t("reg.pinHelp")}
          </p>
        </fieldset>
        <p className="text-sm text-muted">{t("reg.secondaryHelp")}</p>

        {role === "candidate" &&
          (demo ? (
            <ConsentChoices value={consents} onChange={setConsents} />
          ) : (
            <p className="text-sm">
              {t("reg.choicesLater")}
            </p>
          ))}

        <div className="flex items-start gap-2 text-sm">
          <input id="consent-terms" name="consent_terms" type="checkbox" className="mt-1 size-4 shrink-0" required />
          <label htmlFor="consent-terms">
            <TermsConsent demo={demo} />
          </label>
        </div>
        {error && !showCheck && <div role="alert"><Notice tone="bad"><p>{error}</p></Notice></div>}
        <button type="submit" className="btn" disabled={busy} aria-busy={busy}>{t(busy ? "pleaseWait" : "register")}</button>
      </form>
    </>
  );
}

const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - Date.now()) / 1000));

function ConfirmEmail(props: { check: EmailCheck; busy: boolean; error: string | null; onSend: (code?: string) => void; onBack: () => void }) {
  const { t } = useLocale();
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
      <h2 ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">{t("reg.confirmEmail")}</h2>
      <p className="text-sm" role="status">
        <T k="reg.otpSent" values={{ email: <strong className="break-all">{check.sentTo}</strong> }} />
      </p>
      <CodeInput id="email-otp" label={t("field.otp")} autoComplete="one-time-code" value={code} onValue={setCode} invalid={!!error} />
      {error && <div role="alert"><Notice tone="bad"><p>{error}</p></Notice></div>}
      <button type="submit" className="btn-accent w-full" disabled={busy} aria-busy={busy}>{t(busy ? "pleaseWait" : "reg.confirm")}</button>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-outline" disabled={busy || resendIn > 0} onClick={() => { setCode(""); onSend(); }}>
          {resendIn > 0 ? t("otp.resendIn", { n: resendIn }) : t("otp.resend")}
        </button>
        <button type="button" className="btn-outline" disabled={busy} onClick={onBack}>{t("otp.change")}</button>
      </div>
    </form>
  );
}
