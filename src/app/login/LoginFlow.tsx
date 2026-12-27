"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Notice, PortalTag } from "@/components/ui";
import { sendJson } from "@/lib/api";
import type { Role } from "@/lib/auth";

const ROLES: { role: Role; number: string; name: string; text: string; hint: string }[] = [
  {
    role: "candidate",
    number: "01",
    name: "Learner / Candidate",
    text: "See your training record, outcome and matching jobs.",
    hint: "For example, the sample ID DEMO-CANDIDATE.",
  },
  {
    role: "employer",
    number: "02",
    name: "Employer",
    text: "Post jobs and programs, and see your hires.",
    hint: "For example, the sample ID DEMO-EMPLOYER.",
  },
  {
    role: "admin",
    number: "03",
    name: "Reviewer / Admin",
    text: "Monitor outcomes, check records and follow up.",
    hint: "Use the reviewer ID given to you.",
  },
];

// Shown on screen and checked only in the browser: it demonstrates the step and protects nothing.
const DEMO_PIN = "1234";

const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - Date.now()) / 1000));

type Step = "role" | "id" | "pin" | "otp";
const STEP_NAMES: Record<Step, string> = {
  role: "Choose your role",
  id: "Enter your details",
  pin: "Enter the demo PIN",
  otp: "Enter the OTP",
};

interface OtpDetails {
  demoOtp: string | null;
  sentTo: string | null;
  resendAt: number;
  expiresAt: number;
}

export function LoginFlow({ initialRole, demo }: { initialRole: Role | null; demo: boolean }) {
  const [step, setStep] = useState<Step>(initialRole ? "id" : "role");
  const [role, setRole] = useState<Role | null>(initialRole);
  const [loginId, setLoginId] = useState("");
  const [consent, setConsent] = useState(false);
  const [pin, setPin] = useState("");
  const [otp, setOtp] = useState("");
  const [details, setDetails] = useState<OtpDetails | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [resendIn, setResendIn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const heading = useRef<HTMLHeadingElement>(null);
  const hasMoved = useRef(false);
  const selected = ROLES.find((item) => item.role === role);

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

  async function requestOtp(event?: FormEvent) {
    event?.preventDefault();
    setBusy(true);
    setError(null);
    const { ok, body } = await sendJson("/api/auth/request-otp", "POST", { sidh_id: loginId, role });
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
      resendAt: Date.now() + body.resend_after * 1000,
      expiresAt: Date.now() + body.expires_in * 1000,
    });
    // The PIN step is for demo logins only, and a resend stays on the OTP step.
    if (step === "id") goTo(body.demo_otp ? "pin" : "otp");
  }

  async function verifyOtp(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const { ok, body } = await sendJson("/api/auth/verify-otp", "POST", { sidh_id: loginId, role, otp_code: otp });
    if (ok) {
      // A full page load lets the header pick up the new session.
      window.location.assign(body.redirectTo);
      return;
    }
    const left = body.attempts_remaining;
    setError(left === undefined ? body.error : `${body.error} Attempts remaining: ${left}.`);
    setBusy(false);
  }

  function checkPin(event: FormEvent) {
    event.preventDefault();
    if (pin === DEMO_PIN) goTo("otp");
    else setError("That is not the demo PIN shown above.");
  }

  const errorBox = error && (
    <div id="login-error" role="alert">
      <Notice tone="bad">
        <p>{error}</p>
      </Notice>
    </div>
  );
  const describedBy = (id: string) => (error ? `${id} login-error` : id);

  const steps: Step[] = !demo || (details && !details.demoOtp) ? ["role", "id", "otp"] : ["role", "id", "pin", "otp"];

  return (
    <div className="mx-auto grid max-w-4xl border-2 border-link md:grid-cols-[2fr_3fr]">
      <div className="bg-navy p-5 text-on-navy">
        <h2 className="text-lg font-bold">{selected?.name ?? "Welcome to EquiSkill"}</h2>
        <p className="mt-1 text-sm">{selected?.text ?? "Choose how you want to use the platform."}</p>
        <ol className="mt-5 space-y-2 text-sm">
          {steps.map((name, index) => (
            <li
              key={name}
              aria-current={name === step ? "step" : undefined}
              className={`border-l-4 pl-3 ${name === step ? "border-on-navy font-bold" : "border-transparent"}`}
            >
              {index + 1}. {STEP_NAMES[name]}
              {index < steps.indexOf(step) && " (done)"}
            </li>
          ))}
        </ol>
        {demo && (
          <>
            <h3 className="mt-6 text-sm font-bold">OTP channels</h3>
            <dl className="mt-1 space-y-1 text-sm">
              <div>
                <dt className="inline font-semibold">Email: </dt>
                <dd className="inline">active in demo mode, shown on screen and not sent</dd>
              </div>
              <div>
                <dt className="inline font-semibold">SMS: </dt>
                <dd className="inline">sent to registered mobile numbers when a provider is connected</dd>
              </div>
              <div>
                <dt className="inline font-semibold">WhatsApp: </dt>
                <dd className="inline">not active, pending Meta access</dd>
              </div>
            </dl>
          </>
        )}
      </div>

      <div className="min-w-0 p-5">
        <h2 ref={heading} tabIndex={-1} className="mb-4 text-lg font-bold outline-none">
          Step {steps.indexOf(step) + 1} of {steps.length}: {STEP_NAMES[step]}
        </h2>

        {step === "role" && (
          <ul className="space-y-3">
            {ROLES.map((item) => (
              <li key={item.role}>
                <button
                  type="button"
                  className="w-full border border-line p-3 text-left hover:border-link hover:bg-panel"
                  onClick={() => {
                    // Never carry one role's ID over to another.
                    if (item.role !== role) setLoginId("");
                    setRole(item.role);
                    goTo("id");
                  }}
                >
                  <PortalTag number={item.number} />
                  <span className="mt-1 block font-bold">{item.name}</span>
                  <span className="block text-sm text-muted">{item.text}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {step === "id" && (
          <form onSubmit={requestOtp} className="space-y-4">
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
                {(demo || role === "admin") && `${selected?.hint} `}Mobile numbers have 10 digits.
              </p>
            </div>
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
            <Actions>
              <button type="submit" className="btn" disabled={busy}>{busy ? "Please wait" : "Continue"}</button>
              <button type="button" className="btn-outline" disabled={busy} onClick={() => goTo("role")}>Change role</button>
            </Actions>
            {role !== "admin" && (
              <p className="text-sm">
                No SIDH ID? <Link href={`/register?role=${role}`} className="link">Register with your mobile number</Link>
              </p>
            )}
          </form>
        )}

        {step === "pin" && (
          <form onSubmit={checkPin} className="space-y-4">
            <DemoBox label="Demo PIN: shows how this step would look" value={DEMO_PIN} />
            <CodeInput id="pin" label="4-digit demo PIN" length={4} value={pin} onChange={setPin} describedBy={describedBy("pin-help")} invalid={!!error} />
            <p id="pin-help" className="text-sm text-muted">Do not enter a PIN you use anywhere else. This PIN is not sent or saved.</p>
            {errorBox}
            <Actions>
              <button type="submit" className="btn">Continue</button>
              <button type="button" className="btn-outline" onClick={() => goTo("id")}>Back</button>
            </Actions>
          </form>
        )}

        {step === "otp" && details && (
          <form onSubmit={verifyOtp} className="space-y-4">
            <p className="text-sm break-words">
              Logging in as <strong>{loginId.trim().toUpperCase()}</strong>.
            </p>
            {details.demoOtp && <DemoBox label="Demo OTP: shown on screen for this demonstration only" value={details.demoOtp} />}
            {details.sentTo && (
              <p className="text-sm" role="status">
                An OTP was sent to <strong>{details.sentTo}</strong>. It can take a minute to arrive.
              </p>
            )}
            <div>
              <CodeInput id="otp" label="6-digit OTP" length={6} value={otp} onChange={setOtp} describedBy={describedBy("otp-expiry")} invalid={!!error} />
              <p id="otp-expiry" className="mt-1 text-sm">
                {secondsLeft > 0
                  ? `Expires in ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`
                  : "This OTP has expired. Request a new one."}
              </p>
            </div>
            {errorBox}
            <Actions>
              <button type="submit" className="btn" disabled={busy || secondsLeft === 0}>{busy ? "Please wait" : "Log in"}</button>
              <button type="button" className="btn-outline" disabled={busy || resendIn > 0} onClick={() => requestOtp()}>
                {resendIn > 0 ? `Resend OTP in ${resendIn} s` : "Resend OTP"}
              </button>
              <button type="button" className="btn-outline" disabled={busy} onClick={() => goTo("id")}>Change details</button>
            </Actions>
          </form>
        )}
      </div>
    </div>
  );
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>;
}

function DemoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-2 border-dashed border-warn bg-panel p-3 text-center" role="status">
      <p className="text-sm font-semibold">{label}</p>
      <p className="text-2xl font-bold tracking-[0.3em]">{value}</p>
    </div>
  );
}

function CodeInput(props: {
  id: string;
  label: string;
  length: number;
  value: string;
  onChange: (value: string) => void;
  describedBy: string;
  invalid: boolean;
}) {
  const { id, label, length, value, onChange, describedBy, invalid } = props;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <input
        id={id}
        className="field mt-1 text-lg tracking-[0.3em]"
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
        inputMode="numeric"
        autoComplete={id === "otp" ? "one-time-code" : "off"}
        pattern={`\\d{${length}}`}
        title={`${length} digits`}
        maxLength={length}
        required
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
      />
    </div>
  );
}
