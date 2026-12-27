"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Notice } from "@/components/ui";

interface OtpDetails {
  maskedEmail: string;
  demoOtp: string | null;
  expiresAt: number;
}

async function post(url: string, body: object) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { ok: response.ok, body: await response.json() };
  } catch {
    return { ok: false, body: { error: "Could not reach the server. Please try again." } };
  }
}

export function LoginForm() {
  const [sidhId, setSidhId] = useState("");
  const [otp, setOtp] = useState("");
  const [details, setDetails] = useState<OtpDetails | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!details) return;
    const timer = setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((details.expiresAt - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [details]);

  async function requestOtp(event?: FormEvent) {
    event?.preventDefault();
    setBusy(true);
    setError(null);
    const { ok, body } = await post("/api/auth/request-otp", { sidh_id: sidhId });
    if (ok) {
      setOtp("");
      setSecondsLeft(body.expires_in);
      setDetails({
        maskedEmail: body.masked_email,
        demoOtp: body.demo_otp ?? null,
        expiresAt: Date.now() + body.expires_in * 1000,
      });
    } else {
      setError(body.error);
    }
    setBusy(false);
  }

  async function verifyOtp(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const { ok, body } = await post("/api/auth/verify-otp", { sidh_id: sidhId, otp_code: otp });
    if (ok) {
      // A full page load lets the header pick up the new session.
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

  return (
    <div className="grid max-w-4xl items-start gap-6 md:grid-cols-2">
      {!details ? (
        <form onSubmit={requestOtp} className="space-y-4 border border-line p-4">
          <h2 className="font-bold">Step 1 of 2: Enter your SIDH ID</h2>
          <div>
            <label htmlFor="sidh-id" className="text-sm font-semibold">SIDH ID</label>
            <input
              id="sidh-id"
              className="field mt-1 uppercase"
              value={sidhId}
              onChange={(event) => setSidhId(event.target.value)}
              autoComplete="username"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              required
              aria-describedby={error ? "sidh-help login-error" : "sidh-help"}
              aria-invalid={error ? true : undefined}
            />
            <p id="sidh-help" className="mt-1 text-sm text-muted">For example: DEMO-CANDIDATE</p>
          </div>
          {errorBox}
          <button type="submit" className="btn" disabled={busy}>{busy ? "Please wait" : "Get OTP"}</button>
        </form>
      ) : (
        <form onSubmit={verifyOtp} className="space-y-4 border border-line p-4">
          <h2 className="font-bold">Step 2 of 2: Enter the OTP</h2>
          <p className="text-sm break-words">
            SIDH ID: <strong>{sidhId.trim().toUpperCase()}</strong>
            <br />
            Registered email: <strong>{details.maskedEmail}</strong>
          </p>
          {details.demoOtp ? (
            <div className="border-2 border-dashed border-warn bg-panel p-3 text-center" role="status">
              <p className="text-sm font-semibold">Demo OTP: shown on screen for this demonstration only</p>
              <p className="text-2xl font-bold tracking-[0.3em]">{details.demoOtp}</p>
            </div>
          ) : (
            <Notice tone="warn" title="This OTP was not delivered.">
              <p>Email delivery is not connected yet, so you cannot log in with this SIDH ID at present.</p>
            </Notice>
          )}
          <div>
            <label htmlFor="otp" className="text-sm font-semibold">6-digit OTP</label>
            <input
              id="otp"
              className="field mt-1 text-lg tracking-[0.3em]"
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              title="6 digits"
              maxLength={6}
              required
              autoFocus
              aria-describedby={error ? "otp-expiry login-error" : "otp-expiry"}
              aria-invalid={error ? true : undefined}
            />
            <p id="otp-expiry" className="mt-1 text-sm">
              {secondsLeft > 0
                ? `Expires in ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`
                : "This OTP has expired. Request a new one."}
            </p>
          </div>
          {errorBox}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn" disabled={busy || secondsLeft === 0}>{busy ? "Please wait" : "Log in"}</button>
            <button type="button" className="btn-outline" disabled={busy} onClick={() => requestOtp()}>Resend OTP</button>
            <button
              type="button"
              className="btn-outline"
              disabled={busy}
              onClick={() => {
                setDetails(null);
                setError(null);
              }}
            >
              Change SIDH ID
            </button>
          </div>
        </form>
      )}

      <table className="data-table">
        <caption>OTP channels</caption>
        <thead>
          <tr>
            <th scope="col">Channel</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Email</th>
            <td>Active in demo mode: the OTP is shown on screen and no email is sent</td>
          </tr>
          <tr>
            <th scope="row">WhatsApp</th>
            <td>Not active: pending Meta access</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
