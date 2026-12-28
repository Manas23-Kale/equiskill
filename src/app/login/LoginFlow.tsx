"use client";

import { BookOpen, Briefcase, ClipboardCheck, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ComponentProps, type FormEvent } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { Notice } from "@/components/ui";
import { sendJson } from "@/lib/api";
import type { Role } from "@/lib/auth";

const ROLES: { role: Role; icon: LucideIcon; name: string; text: string }[] = [
  { role: "candidate", icon: BookOpen, name: "Learner / Candidate", text: "Find jobs, follow your applications and see your training record." },
  { role: "employer", icon: Briefcase, name: "Employer", text: "Post jobs and programs, and review applicants." },
  { role: "admin", icon: ClipboardCheck, name: "Reviewer / Admin", text: "Monitor outcomes, check records and follow up." },
];

const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - Date.now()) / 1000));

type Step = "role" | "details" | "forgot" | "otp";
const TITLES: Record<Step, string> = {
  role: "Choose your role",
  details: "Log in",
  forgot: "Set a new PIN",
  otp: "Enter the OTP",
};

interface OtpDetails {
  demoOtp: string | null;
  sentTo: string | null;
  settingPin: boolean;
  resendAt: number;
  expiresAt: number;
}

export function LoginFlow({ initialRole, demo }: { initialRole: Role | null; demo: boolean }) {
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
  // The shared demo logins have no PIN. Nothing typed for a real account is treated this way.
  const isDemoLogin = demo && /^\s*DEMO-/i.test(loginId);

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
      ...(settingPin ? { forgot_pin: true } : !isDemoLogin && { pin }),
    });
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
      sentTo: body.sms_sent_to ?? body.email_sent_to,
      settingPin,
      resendAt: Date.now() + body.resend_after * 1000,
      expiresAt: Date.now() + body.expires_in * 1000,
    });
    if (step !== "otp") goTo("otp");
  }

  async function verifyOtp(event: FormEvent) {
    event.preventDefault();
    if (details?.settingPin && newPin !== repeatPin) {
      setError("The two PINs are not the same.");
      return;
    }
    setBusy(true);
    setError(null);
    const { ok, body } = await sendJson("/api/auth/verify-otp", "POST", {
      sidh_id: loginId,
      role,
      otp_code: otp,
      ...(details?.settingPin && { new_pin: newPin }),
    });
    if (ok) {
      window.location.assign(body.redirectTo);
      return;
    }
    const left = body.attempts_remaining;
    setError(left === undefined ? body.error : `${body.error} Attempts remaining: ${left}.`);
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
      <label htmlFor="login-id" className="text-sm font-semibold">SIDH ID, registration ID or mobile number</label>
      <input
        id="login-id"
        className="field mt-1"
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
        {demo && role && `Demo login: DEMO-${role.toUpperCase()}, no PIN needed. `}Mobile numbers have 10 digits.
      </p>
    </div>
  );

  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-lg border border-line bg-page md:grid-cols-[5fr_7fr]">
      <div className="relative hidden md:block">
        <Image src="/media/students-group.jpg" alt="" fill sizes="(min-width: 768px) 430px, 1px" loading="eager" className="object-cover object-[58%_50%]" />
      </div>

      <div className="p-5 sm:p-8 md:min-h-[34rem]">
        <div className="mx-auto max-w-md">
          <div className="mb-5 flex items-center gap-3">
            <BrandLogo className="size-14" />
            <p>
              <span className="block text-lg font-bold">EquiSkill</span>
              <span className="block text-xs text-muted">Skill and Employment Outcome Intelligence Platform</span>
            </p>
          </div>
          <h2 ref={heading} tabIndex={-1} className="text-xl font-bold text-link outline-none">{TITLES[step]}</h2>
          {step === "role" || !selected ? (
            <p className="mt-1 mb-4 text-sm">Track your training, find work and follow what happens next.</p>
          ) : (
            <p className="my-4 flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-panel text-link">
                <selected.icon aria-hidden="true" className="size-5" />
              </span>
              {selected.name}
            </p>
          )}

          {step === "role" && (
            <ul className="space-y-3">
              {ROLES.map((item) => (
                <li key={item.role}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 rounded-md border border-line p-3 text-left hover:border-link hover:bg-panel"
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
                      <span className="block font-bold">{item.name}</span>
                      <span className="block text-sm text-muted">{item.text}</span>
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
                  <CodeInput id="pin" label="6-digit PIN" type="password" autoComplete="current-password" value={pin} onValue={setPin} invalid={!!error} />
                  <button type="button" className="link mt-1 text-sm" onClick={() => goTo("forgot")}>Forgot your PIN, or never set one?</button>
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
                  I agree to the <Link href="/policies#terms" target="_blank" className="link">terms of use</Link> and{" "}
                  <Link href="/policies#privacy" target="_blank" className="link">privacy notes</Link> (open in a new tab)
                  {demo && ", and I understand this is a demonstration"}.
                </label>
              </div>
              {errorBox}
              <button type="submit" className="btn-accent w-full px-8 uppercase sm:w-auto" disabled={busy}>{busy ? "Please wait" : "Continue"}</button>
              <div className="space-y-2 border-t border-line pt-4 text-sm">
                <p>
                  Not {selected?.role === "candidate" ? "a learner" : selected?.role === "employer" ? "an employer" : "a reviewer"}?{" "}
                  <button type="button" className="link font-bold" disabled={busy} onClick={() => goTo("role")}>Change Role</button>
                </p>
                {role !== "admin" && (
                  <p>
                    <Link href={`/register?role=${role}`} className="link font-bold">No SIDH ID registered with your mobile number</Link>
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
              <p className="text-sm">We will send an OTP to the mobile number on record. You can then choose a new PIN.</p>
              {idField}
              {errorBox}
              <button type="submit" className="btn-accent w-full" disabled={busy}>{busy ? "Please wait" : "Send OTP"}</button>
              <button type="button" className="btn-outline w-full" disabled={busy} onClick={() => goTo("details")}>Back</button>
            </form>
          )}

          {step === "otp" && details && (
            <form onSubmit={verifyOtp} className="space-y-4">
              <p className="text-sm break-words">
                {details.settingPin ? "Setting a PIN for" : "Logging in as"} <strong>{loginId.trim().toUpperCase()}</strong>.
              </p>
              {details.demoOtp && (
                <div className="border-2 border-dashed border-warn bg-panel p-3 text-center" role="status">
                  <p className="text-sm font-semibold">Demo OTP: shown for the shared demo logins only</p>
                  <p className="text-2xl font-bold tracking-[0.3em]">{details.demoOtp}</p>
                </div>
              )}
              {!details.demoOtp && (
                <p className="text-sm" role="status">
                  {details.sentTo ? (
                    <>An OTP was sent to <strong>{details.sentTo}</strong>. It can take a minute to arrive.</>
                  ) : (
                    "If this account has a mobile number on record, an OTP has been sent to it."
                  )}
                </p>
              )}
              <div>
                <CodeInput id="otp" label="6-digit OTP" autoComplete="one-time-code" value={otp} onValue={setOtp} aria-describedby={describedBy("otp-expiry")} invalid={!!error} />
                <p id="otp-expiry" className="mt-1 text-sm">
                  {secondsLeft > 0
                    ? `Expires in ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`
                    : "This OTP has expired. Request a new one."}
                </p>
              </div>
              {details.settingPin && (
                <>
                  <CodeInput id="new-pin" label="New 6-digit PIN" type="password" autoComplete="new-password" value={newPin} onValue={setNewPin} />
                  <CodeInput id="repeat-pin" label="Type the new PIN again" type="password" autoComplete="new-password" value={repeatPin} onValue={setRepeatPin} />
                </>
              )}
              {errorBox}
              <button type="submit" className="btn-accent w-full" disabled={busy || secondsLeft === 0}>
                {busy ? "Please wait" : details.settingPin ? "Save PIN and log in" : "Log in"}
              </button>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-outline" disabled={busy || resendIn > 0} onClick={() => start(details.settingPin)}>
                  {resendIn > 0 ? `Resend OTP in ${resendIn} s` : "Resend OTP"}
                </button>
                <button type="button" className="btn-outline" disabled={busy} onClick={() => goTo("details")}>Change details</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/** Six digits, used for PINs and OTPs. */
function CodeInput(props: { id: string; label: string; onValue: (value: string) => void; invalid?: boolean } & ComponentProps<"input">) {
  const { id, label, onValue, invalid, ...input } = props;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <input
        {...input}
        id={id}
        className="field mt-1 text-lg tracking-[0.3em]"
        onChange={(event) => onValue(event.target.value.replace(/\D/g, ""))}
        inputMode="numeric"
        pattern="\d{6}"
        title="6 digits"
        maxLength={6}
        required
        aria-invalid={invalid || undefined}
      />
    </div>
  );
}
