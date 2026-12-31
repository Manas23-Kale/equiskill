"use client";

import { BookOpen, Briefcase, ClipboardCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { CodeInput } from "@/components/CodeInput";
import { TermsConsent } from "@/components/TermsConsent";
import { Notice } from "@/components/ui";
import { T, useLocale } from "@/i18n/LocaleContext";
import { sendJson } from "@/lib/api";
import type { Role } from "@/lib/auth";
import { LoginPanel } from "./LoginPanel";

const ROLES = [
  { role: "candidate", icon: BookOpen, name: "role.candidate", text: "login.candidateText", not: "login.notCandidate" },
  { role: "employer", icon: Briefcase, name: "role.employer", text: "login.employerText", not: "login.notEmployer" },
  { role: "admin", icon: ClipboardCheck, name: "role.admin", text: "login.adminText", not: "login.notAdmin" },
] as const;

const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - Date.now()) / 1000));

type Step = "role" | "details" | "forgot" | "otp";
const TITLES = { role: "login.chooseRole", details: "logIn", forgot: "login.setPin", otp: "login.enterOtp" } as const;

interface OtpDetails {
  demoOtp: string | null;
  phone: string | null;
  email: string | null;
  settingPin: boolean;
  resendAt: number;
  expiresAt: number;
}

export function LoginFlow({ initialRole, demo }: { initialRole: Role | null; demo: boolean }) {
  const { locale, t } = useLocale();
  const [step, setStep] = useState<Step>(initialRole ? "details" : "role");
  const [role, setRole] = useState<Role | null>(initialRole);
  const [loginId, setLoginId] = useState("");
  const [consent, setConsent] = useState(false);
  const [pin, setPin] = useState("");
  const [otp, setOtp] = useState("");
  const [newPin, setNewPin] = useState("");
  const [repeatPin, setRepeatPin] = useState("");
  const [details, setDetails] = useState<OtpDetails | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [resendIn, setResendIn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const heading = useRef<HTMLHeadingElement>(null);
  const hasMoved = useRef(false);
  const selected = ROLES.find((item) => item.role === role);
  // The shared demo logins, one candidate and one employer, have no PIN. Nothing typed for a real account is treated this way.
  const isDemoLogin = demo && role !== "admin" && /^\s*DEMO-/i.test(loginId);

  useEffect(() => {
    if (!details) return;
    const timer = setInterval(() => {
      setSecondsLeft(secondsUntil(details.expiresAt));
      setResendIn(secondsUntil(details.resendAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [details]);

  // Each step replaces the last, so move focus to its heading, but not when the page first opens.
  useEffect(() => {
    if (hasMoved.current) heading.current?.focus();
  }, [step]);

  function goTo(next: Step) {
    hasMoved.current = true;
    setError(null);
    setStep(next);
  }

  async function start(settingPin: boolean) {
    setBusy(true);
    setError(null);
    const { ok, body } = await sendJson("/api/auth/request-otp", "POST", {
      sidh_id: loginId,
      role,
      locale,
      ...(settingPin ? { forgot_pin: true } : !isDemoLogin && { pin }),
    }, t("offline"));
    if (ok && body.redirectTo) {
      // A full page load lets the header pick up the new session.
      window.location.assign(body.redirectTo);
      return;
    }
    setBusy(false);
    if (!ok) {
      setError(body.error);
      return;
    }
    setOtp("");
    setSecondsLeft(body.expires_in);
    setResendIn(body.resend_after);
    setDetails({
      demoOtp: body.demo_otp ?? null,
      phone: body.sms_sent_to,
      email: body.email_sent_to,
      settingPin,
      resendAt: Date.now() + body.resend_after * 1000,
      expiresAt: Date.now() + body.expires_in * 1000,
    });
    if (step !== "otp") goTo("otp");
  }

  async function verifyOtp(event: FormEvent) {
    event.preventDefault();
    if (details?.settingPin && newPin !== repeatPin) {
      setError(t("pin.different"));
      return;
    }
    setBusy(true);
    setError(null);
    const { ok, body } = await sendJson("/api/auth/verify-otp", "POST", {
      sidh_id: loginId,
      role,
      locale,
      otp_code: otp,
      ...(details?.settingPin && { new_pin: newPin }),
    }, t("offline"));
    if (ok) {
      window.location.assign(body.redirectTo);
      return;
    }
    const left = body.attempts_remaining;
    setError(left === undefined ? body.error : `${body.error} ${t("attemptsLeft", { n: left })}`);
    setBusy(false);
  }

  const errorBox = error && (
    <div id="login-error" role="alert">
      <Notice tone="bad">
        <p>{error}</p>
      </Notice>
    </div>
  );
  const describedBy = (id: string) => (error ? `${id} login-error` : id);

  const idField = (
    <div>
      <label htmlFor="login-id" className="text-sm font-semibold">{t("login.id")}</label>
      <input
        id="login-id"
        className="field mt-1 font-mono"
        value={loginId}
        onChange={(event) => setLoginId(event.target.value)}
        autoComplete="username"
        spellCheck={false}
        maxLength={40}
        required
        aria-describedby={describedBy("login-id-help")}
        aria-invalid={error ? true : undefined}
      />
      <p id="login-id-help" className="mt-1 text-sm text-muted">
        {demo && role && role !== "admin" && `${t("login.demoHelp", { id: `DEMO-${role.toUpperCase()}` })} `}{t("login.mobileHelp")}
      </p>
    </div>
  );

  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-lg border border-line bg-page md:grid-cols-[5fr_7fr]">
      <LoginPanel firstStep={step === "role"} />

      <div className="p-5 sm:p-8 md:min-h-[34rem]">
        <div className="mx-auto max-w-md">
          <div className="mb-5 flex items-center gap-3">
            <BrandLogo className="size-14" />
            <p>
              <span className="block text-lg font-bold">EquiSkill</span>
              <span className="block text-xs text-muted">{t("tagline")}</span>
            </p>
          </div>
          <h2 ref={heading} tabIndex={-1} className="text-xl font-bold text-link outline-none">{t(TITLES[step])}</h2>
          {step === "role" || !selected ? (
            <p className="mt-1 mb-4 text-sm">{t("login.intro")}</p>
          ) : (
            <p className="my-4 flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-panel text-link">
                <selected.icon aria-hidden="true" className="size-5" />
              </span>
              {t(selected.name)}
            </p>
          )}

          {step === "role" && (
            <ul className="space-y-3">
              {ROLES.map((item) => (
                <li key={item.role}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 lift min-h-11 border border-line p-3 text-left hover:bg-ticker"
                    onClick={() => {
                      // Never carry one role's details over to another.
                      if (item.role !== role) {
                        setLoginId("");
                        setPin("");
                      }
                      setRole(item.role);
                      goTo("details");
                    }}
                  >
                    <item.icon aria-hidden="true" className="size-6 shrink-0 text-link" />
                    <span>
                      <span className="block font-bold">{t(item.name)}</span>
                      <span className="block text-sm text-muted">{t(item.text)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {step === "details" && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                start(false);
              }}
              className="space-y-4"
            >
              {idField}
              {!isDemoLogin && (
                <div>
                  <CodeInput id="pin" label={t("field.pin")} type="password" autoComplete="current-password" value={pin} onValue={setPin} invalid={!!error} />
                  <button type="button" className="link mt-1 text-left text-sm pointer-coarse:py-2.5" onClick={() => goTo("forgot")}>{t("login.forgot")}</button>
                </div>
              )}
              <div className="flex items-start gap-2 text-sm">
                <input
                  id="consent"
                  type="checkbox"
                  className="mt-1 size-4 shrink-0"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  required
                />
                <label htmlFor="consent">
                  <TermsConsent demo={demo} />
                </label>
              </div>
              {errorBox}
              <button type="submit" className="btn-accent w-full px-8 uppercase sm:w-auto" disabled={busy} aria-busy={busy}>{t(busy ? "pleaseWait" : "login.continue")}</button>
              <div className="space-y-2 border-t border-line pt-4 text-sm">
                <p>
                  {selected && t(selected.not)}{" "}
                  <button type="button" className="link font-bold pointer-coarse:py-2.5" disabled={busy} onClick={() => goTo("role")}>{t("login.changeRole")}</button>
                </p>
                {role !== "admin" && (
                  <p>
                    <Link href={`/register?role=${role}`} className="link inline-block font-bold pointer-coarse:py-2.5">{t("login.noId")}</Link>
                  </p>
                )}
              </div>
            </form>
          )}

          {step === "forgot" && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                start(true);
              }}
              className="space-y-4"
            >
              <p className="text-sm">{t("login.forgotText")}</p>
              {idField}
              {errorBox}
              <button type="submit" className="btn-accent w-full" disabled={busy} aria-busy={busy}>{t(busy ? "pleaseWait" : "login.sendOtp")}</button>
              <button type="button" className="btn-outline w-full" disabled={busy} onClick={() => goTo("details")}>{t("back")}</button>
            </form>
          )}

          {step === "otp" && details && (
            <form onSubmit={verifyOtp} className="space-y-4">
              <p className="text-sm break-words">
                <T k={details.settingPin ? "login.settingPinFor" : "login.loggingInAs"} values={{ id: <strong className="font-mono">{loginId.trim().toUpperCase()}</strong> }} />
              </p>
              {details.demoOtp && (
                <div className="border-2 border-dashed border-warn bg-panel p-3 text-center" role="status">
                  <p className="text-sm font-semibold">{t("login.demoOtp")}</p>
                  <p className="font-mono text-2xl font-bold tracking-[0.3em]">{details.demoOtp}</p>
                </div>
              )}
              {!details.demoOtp && (
                <p className="text-sm" role="status">
                  {details.email ? (
                    <T k="login.sentEmail" values={{ email: <strong className="break-all">{details.email}</strong> }} />
                  ) : details.phone ? (
                    <T k="login.sentPhone" values={{ phone: <strong className="font-mono">{details.phone}</strong> }} />
                  ) : (
                    t("login.sentMaybe")
                  )}
                </p>
              )}
              <div>
                <CodeInput id="otp" label={t("field.otp")} autoComplete="one-time-code" value={otp} onValue={setOtp} aria-describedby={describedBy("otp-expiry")} invalid={!!error} />
                <p id="otp-expiry" className="mt-1 text-sm">
                  {secondsLeft > 0
                    ? t("login.expires", { time: `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}` })
                    : t("login.expired")}
                </p>
              </div>
              {details.settingPin && (
                <>
                  <CodeInput id="new-pin" label={t("login.newPin")} type="password" autoComplete="new-password" value={newPin} onValue={setNewPin} />
                  <CodeInput id="repeat-pin" label={t("login.repeatPin")} type="password" autoComplete="new-password" value={repeatPin} onValue={setRepeatPin} />
                </>
              )}
              {errorBox}
              <button type="submit" className="btn-accent w-full" disabled={busy || secondsLeft === 0} aria-busy={busy}>
                {t(busy ? "pleaseWait" : details.settingPin ? "login.savePin" : "logIn")}
              </button>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-outline" disabled={busy || resendIn > 0} onClick={() => start(details.settingPin)}>
                  {resendIn > 0 ? t("otp.resendIn", { n: resendIn }) : t("otp.resend")}
                </button>
                <button type="button" className="btn-outline" disabled={busy} onClick={() => goTo("details")}>{t("otp.change")}</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
