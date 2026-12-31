"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { FactTable, Notice } from "@/components/ui";
import { T, useLocale } from "@/i18n/LocaleContext";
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
  const { t, option } = useLocale();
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
      <h2 id="job-title" lang="en" className="text-lg font-bold">{job.title}</h2>
      <p className="mb-3 text-sm">{job.company.name}</p>
      <FactTable
        caption={t("job.details")}
        facts={[
          [t("jobs.type"), t(isProgram ? "jobs.program" : "jobs.job")],
          [t(isProgram ? "job.stipend" : "job.monthlyPay"), formatSalaryRange(job.min_salary, job.max_salary)],
          [t(isProgram ? "job.taught" : "job.needed"), job.required_skills?.join(", ") || t("jobs.notListed")],
          [t("field.sector"), option(job.sector)],
          [t("jobs.location"), `${job.district}, ${option(STATES[job.state] ?? job.state)}`],
          [t("job.description"), job.description || t("job.noDescription")],
        ]}
      />

      <div className="mt-4 space-y-4">
        {sent ? (
          <div role="status">
            <Notice tone="good" title={t("job.sent")}>
              <p><T k="job.sentText" values={{ link: <Link href="/candidate/applications" className="link">{t("job.myApplications")}</Link> }} /></p>
            </Notice>
          </div>
        ) : status ? (
          <Notice title={t("job.applied", { status: option(APPLICATION_LABELS[status]) })} />
        ) : viewer.kind === "candidate" ? (
          <form onSubmit={apply} className="space-y-3 border border-line p-3" id="apply-form">
            <label className="block text-sm font-semibold">
              {t("job.message")}
              <textarea name="message" rows={3} maxLength={500} className="field mt-1 font-normal" />
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="share_contact" className="mt-1 size-4 shrink-0" disabled={!!viewer.phoneProblem} />
              <span>{t("job.share")}</span>
            </label>
            {viewer.phoneProblem && <p className="text-sm">{viewer.phoneProblem}</p>}
            <p className="text-sm text-muted">
              {t("job.sees")}
            </p>
            {error && <div role="alert"><Notice tone="bad"><p>{error}</p></Notice></div>}
            <button type="submit" className="btn-accent" disabled={busy} aria-busy={busy}>{t(busy ? "pleaseWait" : "job.submit")}</button>
          </form>
        ) : viewer.kind === "guest" ? (
          <Notice title={t("job.guest")}>
            <p>
              <T
                k="job.guestText"
                values={{
                  login: <Link href="/login?role=candidate" className="link">{t("logIn")}</Link>,
                  register: <Link href="/register" className="link">{t("job.guestRegister")}</Link>,
                }}
              />
            </p>
          </Notice>
        ) : (
          <Notice title={t("job.onlyCandidates")} />
        )}
        <button type="button" className="btn-outline" onClick={() => dialog.current?.close()}>{t("close")}</button>
      </div>
    </dialog>
  );
}
