"use client";

import { useEffect, useRef, useState } from "react";
import { Notice } from "@/components/ui";
import {
  CALL_LANGUAGES, cleanMessage, defaultMessage, MAX_CALL_MESSAGE, SECONDARY_MESSAGES, type CallLanguage, type Contact,
} from "@/lib/callScripts";

export interface CallTarget {
  outcomeId: string;
  name: string;
  sidhId: string;
  primaryPhone: string | null;
  secondaryPhone: string | null;
}

type Step =
  | { name: "choose" }
  | { name: "confirm" }
  | { name: "calling" }
  | { name: "done"; simulated: boolean; status: string }
  | { name: "failed"; message: string };

export function CallDialog(props: { target: CallTarget; allowOverride: boolean; onClose: () => void }) {
  const { target, allowOverride, onClose } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<Step>({ name: "choose" });
  const [contact, setContact] = useState<Contact>("primary");
  const [override, setOverride] = useState("");
  const [language, setLanguage] = useState<CallLanguage>("en-IN");
  // Null until the reviewer changes the default, so switching language can still swap the default.
  const [typed, setTyped] = useState<string | null>(null);

  // showModal traps focus, and closing returns it to the button that opened the dialog.
  useEffect(() => {
    const element = dialog.current;
    if (!element?.open) element?.showModal();
  }, []);

  // Each step replaces the last, so move focus to the heading and let it be read out.
  useEffect(() => heading.current?.focus(), [step.name]);

  const phones: Record<Contact, string | null> = { primary: target.primaryPhone, secondary: target.secondaryPhone };
  const standard = defaultMessage({ name: target.name, sidhId: target.sidhId }, language);
  const custom = cleanMessage(typed ?? "");
  const message = contact === "secondary" ? SECONDARY_MESSAGES[language] : custom || standard;
  const overrideNumber = override && `+91 ${override}`;

  async function placeCall() {
    setStep({ name: "calling" });
    try {
      const response = await fetch("/api/admin/call-followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidate_outcome_id: target.outcomeId,
          contact_type: contact,
          language,
          ...(contact === "primary" && { message }),
          ...(override && { override_phone: `+91${override}` }),
        }),
      });
      const body = await response.json();
      setStep(
        response.ok
          ? { name: "done", simulated: body.simulated, status: body.status }
          : { name: "failed", message: body.error ?? "The call could not be placed." },
      );
    } catch {
      // The request may have arrived, so do not say that no call was made.
      setStep({ name: "failed", message: "The server's reply was lost, so a call may have been placed. Check before trying again." });
    }
  }

  const titles: Record<Step["name"], string> = {
    choose: "Trigger follow-up call",
    confirm: "Confirm the call",
    calling: "Placing the call",
    done: "Call result",
    failed: "Call result",
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="call-title"
      onCancel={(event) => {
        if (step.name === "calling") event.preventDefault();
      }}
      onClose={onClose}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto border-2 border-link bg-page p-4 text-ink backdrop:bg-black/60"
    >
      <h2 id="call-title" ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">{titles[step.name]}</h2>
      <p className="mb-4 text-sm">{target.name}, <span className="font-mono">{target.sidhId}</span></p>

      {step.name === "choose" && (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setStep({ name: "confirm" });
          }}
        >
          <fieldset className="border border-line p-3">
            <legend className="px-1 text-sm font-semibold">Who to call</legend>
            {(["primary", "secondary"] as const).map((type) => {
              // An override number replaces the stored one, so a missing number is then fine.
              const unavailable = !phones[type] && !override;
              return (
                <label key={type} className="flex min-h-9 items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="contact"
                    required
                    checked={contact === type && !unavailable}
                    disabled={unavailable}
                    onChange={() => setContact(type)}
                  />
                  {type === "primary" ? "Primary contact" : "Secondary contact"}: {phones[type] ? <span className="font-mono">{phones[type]}</span> : "no number on record"}
                </label>
              );
            })}
          </fieldset>
          {allowOverride && <div>
            <label htmlFor="override" className="text-sm font-semibold">Call this number instead (optional)</label>
            <div className="mt-1 flex items-center gap-2">
              <span className="font-mono text-sm">+91</span>
              <input
                id="override"
                type="tel"
                inputMode="numeric"
                autoComplete="off"
                className="field"
                value={override}
                onChange={(event) => setOverride(event.target.value.replace(/\D/g, ""))}
                pattern="[6-9][0-9]{9}"
                maxLength={10}
                title="A 10-digit Indian mobile number starting with 6, 7, 8 or 9"
                aria-describedby="override-help"
              />
            </div>
            <p id="override-help" className="mt-1 text-sm text-muted">10-digit Indian mobile number. Places a live call, unless this is a sample person.</p>
          </div>}
          <fieldset className="border border-line p-3">
            <legend className="px-1 text-sm font-semibold">Voice language</legend>
            <div className="flex flex-wrap gap-x-6">
              {(Object.keys(CALL_LANGUAGES) as CallLanguage[]).map((code) => (
                <label key={code} className="flex min-h-9 items-center gap-2 text-sm">
                  <input type="radio" name="language" checked={language === code} onChange={() => setLanguage(code)} />
                  {CALL_LANGUAGES[code]}
                </label>
              ))}
            </div>
          </fieldset>
          {contact === "secondary" ? (
            <p className="text-sm">A secondary contact always hears the standard message, which does not mention training, work or a name.</p>
          ) : (
            <div>
              <label htmlFor="message" className="text-sm font-semibold">Custom Voice Message</label>
              <textarea
                id="message"
                rows={6}
                lang={language}
                className="field mt-1"
                value={typed ?? standard}
                maxLength={MAX_CALL_MESSAGE}
                onChange={(event) => setTyped(event.target.value)}
                aria-describedby="message-help message-count"
              />
              <p id="message-count" className="text-sm">{(typed ?? standard).length} of {MAX_CALL_MESSAGE} characters</p>
              <p id="message-help" className="mt-1 text-sm text-muted">
                Write in the language chosen above. Someone else may answer, so leave out private details. If this is blank, the standard message is read.
              </p>
              {typed !== null && (
                <button type="button" className="btn-outline mt-2" onClick={() => setTyped(null)}>Use the standard message</button>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn">Continue</button>
            <button type="button" className="btn-outline" onClick={() => dialog.current?.close()}>Cancel</button>
          </div>
        </form>
      )}

      {(step.name === "confirm" || step.name === "calling") && (
        <div className="space-y-4">
          <Notice tone="warn" title={`Call ${overrideNumber || phones[contact]} as the ${contact} contact?`}>
            <p>
              {overrideNumber
                ? "This will place a live call through Twilio, unless this is a sample person."
                : "A valid number gets a live call through Twilio. Calls to sample people are simulated."}
            </p>
          </Notice>
          <div>
            <h3 className="text-sm font-semibold">They will hear, in {CALL_LANGUAGES[language]}</h3>
            <p lang={language} className="mt-1 max-h-60 overflow-y-auto border border-line bg-panel p-3 text-sm break-words whitespace-pre-line" tabIndex={0} role="region" aria-label="Message preview">{message}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" disabled={step.name === "calling"} aria-busy={step.name === "calling"} onClick={placeCall}>
              {step.name === "calling" ? "Calling, please wait" : "Place call"}
            </button>
            <button type="button" className="btn-outline" disabled={step.name === "calling"} onClick={() => setStep({ name: "choose" })}>
              Back
            </button>
          </div>
        </div>
      )}

      {(step.name === "done" || step.name === "failed") && (
        <div className="space-y-4">
          <div role="status">
            {step.name === "failed" ? (
              <Notice tone="bad" title="ERROR">
                <p>{step.message}</p>
              </Notice>
            ) : step.simulated ? (
              <Notice title="SIMULATED">
                <p>No phone rang, because this is a sample record. The simulated call and its message were logged.</p>
              </Notice>
            ) : (
              <Notice tone="good" title="LIVE">
                <p>Twilio accepted the call. Status: {step.status}. Refresh the call log to see later changes.</p>
              </Notice>
            )}
          </div>
          <button type="button" className="btn" onClick={() => dialog.current?.close()}>Close</button>
        </div>
      )}
    </dialog>
  );
}
