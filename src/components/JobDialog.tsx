"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { FactTable, Notice } from "@/components/ui";
import { sendJson } from "@/lib/api";
import { formatSalaryRange } from "@/lib/format";
import type { Job } from "@/lib/jobs";
import { APPLICATION_LABELS, STATES, type ApplicationStatus } from "@/lib/reference";

export interface Viewer {
  kind: "guest" | "candidate" | "other";
  /** Job ID to the status of this candidate's application. Withdrawn ones are left out. */
  applied: Record<string, ApplicationStatus>;
  /** Why the candidate cannot share a phone number yet. */
  phoneProblem?: string;
}

/** Full details of one listing, with the application form for candidates. */
export function JobDialog({ job, viewer, onClose }: { job: Job; viewer: Viewer; onClose: () => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isProgram = job.listing_type === "program";
  const status = viewer.applied[job.id];

  // showModal traps focus, and closing returns it to the button that opened the dialog.
  useEffect(() => {
    const element = dialog.current;
    if (!element?.open) element?.showModal();
  }, []);

  async function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    const { ok, body } = await sendJson("/api/candidate/applications", "POST", {
      job_id: job.id,
      message: form.get("message"),
      share_contact: form.get("share_contact") === "on",
    });
    setBusy(false);
    if (ok) {
      setSent(true);
      router.refresh();
    } else {
      setError(body.error);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="job-title"
      onClose={onClose}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto border-2 border-link bg-page p-4 text-ink backdrop:bg-black/60"
    >
      <h2 id="job-title" className="text-lg font-bold">{job.title}</h2>
      <p className="mb-3 text-sm">{job.company.name}</p>
      <FactTable
        caption="Details"
        facts={[
          ["Type", isProgram ? "Skilling program" : "Job"],
          [isProgram ? "Monthly stipend" : "Monthly pay", formatSalaryRange(job.min_salary, job.max_salary)],
          [isProgram ? "Skills taught" : "Skills needed", job.required_skills?.join(", ") || "Not listed"],
          ["Sector", job.sector],
          ["Location", `${job.district}, ${STATES[job.state] ?? job.state}`],
          ["Description", job.description || "The employer has not added a description."],
        ]}
      />

      <div className="mt-4 space-y-4">
        {sent ? (
          <div role="status">
            <Notice tone="good" title="Your application was sent.">
              <p>The employer can see it now. Follow its progress in <Link href="/candidate/applications" className="link">My applications</Link>.</p>
            </Notice>
          </div>
        ) : status ? (
          <Notice title={`You have applied. Status: ${APPLICATION_LABELS[status]}.`} />
        ) : viewer.kind === "candidate" ? (
          <form onSubmit={apply} className="space-y-3 border border-line p-3" id="apply-form">
            <label className="block text-sm font-semibold">
              Message to the employer (optional)
              <textarea name="message" rows={3} maxLength={500} className="field mt-1 font-normal" />
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="share_contact" className="mt-1 size-4 shrink-0" disabled={!!viewer.phoneProblem} />
              <span>Share my email and mobile number with this employer, so they can contact me.</span>
            </label>
            {viewer.phoneProblem && <p className="text-sm">{viewer.phoneProblem}</p>}
            <p className="text-sm text-muted">
              The employer will see your name, location, saved skills, summary, match and readiness scores, and this message. Contact details in the message are removed.
            </p>
            {error && <div role="alert"><Notice tone="bad"><p>{error}</p></Notice></div>}
            <button type="submit" className="btn-accent" disabled={busy}>{busy ? "Please wait" : "Submit application"}</button>
          </form>
        ) : viewer.kind === "guest" ? (
          <Notice title="Log in as a candidate to apply.">
            <p>
              <Link href="/login?role=candidate" className="link">Log in</Link> or{" "}
              <Link href="/register" className="link">register with your mobile number</Link>.
            </p>
          </Notice>
        ) : (
          <Notice title="Only candidates can apply." />
        )}
        <button type="button" className="btn-outline" onClick={() => dialog.current?.close()}>Close</button>
      </div>
    </dialog>
  );
}
