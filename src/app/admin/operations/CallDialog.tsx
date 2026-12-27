"use client";

import { useEffect, useRef, useState } from "react";
import { Notice } from "@/components/ui";

export interface CallTarget {
  outcomeId: string;
  name: string;
  sidhId: string;
  primaryPhone: string | null;
  secondaryPhone: string | null;
}

type Contact = "primary" | "secondary";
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

  // showModal traps focus, and closing returns it to the button that opened the dialog.
  useEffect(() => {
    const element = dialog.current;
    if (!element?.open) element?.showModal();
  }, []);

  // Each step replaces the last, so move focus to the heading and let it be read out.
  useEffect(() => heading.current?.focus(), [step.name]);

  const phones: Record<Contact, string | null> = { primary: target.primaryPhone, secondary: target.secondaryPhone };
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
      className="m-auto w-[calc(100%-2rem)] max-w-lg border-2 border-link bg-page p-4 text-ink backdrop:bg-black/60"
    >
      <h2 id="call-title" ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">{titles[step.name]}</h2>
      <p className="mb-4 text-sm">{target.name}, {target.sidhId}</p>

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
                  {type === "primary" ? "Primary contact" : "Secondary contact"}: {phones[type] ?? "no number on record"}
                </label>
              );
            })}
          </fieldset>
          {allowOverride && <div>
            <label htmlFor="override" className="text-sm font-semibold">Call this number instead (optional)</label>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-sm">+91</span>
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
            <p id="override-help" className="mt-1 text-sm text-muted">10-digit Indian mobile number. This always places a live call.</p>
          </div>}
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
                ? "This will place a live call through Twilio."
                : "A valid number gets a live call through Twilio. Sample numbers are simulated."}
            </p>
            {contact === "secondary" && <p className="mt-1">They will hear a short message that does not mention training, work or a name.</p>}
          </Notice>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" disabled={step.name === "calling"} onClick={placeCall}>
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
                <p>No phone rang. This is a sample number, and the simulated call was logged.</p>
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
