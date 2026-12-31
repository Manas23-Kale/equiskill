"use client";

import { useState, type FormEvent } from "react";
import { SelectField, TextField } from "@/components/fields";
import { closeDialog, FormDialog } from "@/components/FormDialog";
import { ErrorNotice, Loading, Notice } from "@/components/ui";
import { sendJson } from "@/lib/api";
import { formatDate, formatDateTime, formatInr } from "@/lib/format";
import type { OutcomeReview } from "@/lib/outcomeUpdates";
import { EMPLOYMENT_LABELS, FEEDBACK_LABELS, GRADUATE_LABELS, MAX_MONTHLY_PAY, MAX_MONTHS_IN_WORK } from "@/lib/reference";
import { useApi } from "@/lib/useApi";

export interface OutcomeTarget {
  id: string;
  name: string;
  sidhId: string;
}

export function OutcomeDialog({ target, onClose, onSaved }: { target: OutcomeTarget; onClose: () => void; onSaved: () => void }) {
  const { data, error, reload } = useApi<OutcomeReview>(`/api/admin/outcomes/${target.id}`);
  return (
    <FormDialog title="Update outcome" subtitle={<>{target.name}, <span className="font-mono">{target.sidhId}</span></>} onClose={onClose}>
      {error ? (
        <ErrorNotice message={error} onRetry={reload} />
      ) : !data ? (
        <Loading label="Loading the record" />
      ) : (
        <>
          <OutcomeForm id={target.id} review={data} onSaved={onSaved} />
          <History history={data.history} />
        </>
      )}
    </FormDialog>
  );
}

function OutcomeForm({ id, review, onSaved }: { id: string; review: OutcomeReview; onSaved: () => void }) {
  const { outcome, companies } = review;
  const [status, setStatus] = useState<string>(outcome.employment_status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasPay = ["employed", "self_employed", "apprentice"].includes(status);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    setBusy(true);
    setError(null);
    const { ok, body } = await sendJson(`/api/admin/outcomes/${id}`, "PATCH", {
      seen: outcome.updated_at,
      graduate_status: text("graduate_status"),
      employment_status: status,
      company_id: text("company_id") || null,
      monthly_salary: text("monthly_salary") ? Number(text("monthly_salary")) : null,
      retention_months: Number(text("retention_months")),
      feedback_status: text("feedback_status"),
      last_feedback_date: text("last_feedback_date") || null,
      note: text("note"),
    });
    if (ok) {
      closeDialog(element);
      onSaved();
      return;
    }
    setBusy(false);
    setError(body.error);
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="Training status" name="graduate_status" options={Object.entries(GRADUATE_LABELS)} defaultValue={outcome.graduate_status} required />
        <SelectField label="Employment status" options={Object.entries(EMPLOYMENT_LABELS)} value={status} onChange={(event) => setStatus(event.target.value)} required />
        {status !== "self_employed" && (
          <label className="block text-sm font-semibold">
            {hasPay ? "Company" : "Last company"}
            <select name="company_id" defaultValue={outcome.company_id ?? ""} className="field mt-1 font-normal">
              <option value="">None recorded</option>
              {companies.map((company) => <option key={company.id} value={company.id}>{company.name}, {company.state}</option>)}
            </select>
          </label>
        )}
        {hasPay && (
          <TextField label="Monthly pay in rupees" name="monthly_salary" type="number" min={0} max={MAX_MONTHLY_PAY} step={1} defaultValue={outcome.monthly_salary ?? ""} />
        )}
        <TextField label="Months in work" name="retention_months" type="number" min={0} max={MAX_MONTHS_IN_WORK} step={1} defaultValue={outcome.retention_months} required />
        <SelectField label="Follow-up status" name="feedback_status" options={Object.entries(FEEDBACK_LABELS)} defaultValue={outcome.feedback_status} required />
        <TextField label="Last follow-up date" name="last_feedback_date" type="date" defaultValue={outcome.last_feedback_date ?? ""} />
      </div>
      <TextField label="Where this information came from" name="note" minLength={5} maxLength={300} placeholder="For example: follow-up call on 05/01/2027" required />
      <p className="text-sm text-muted">
        Do not write contact details. A new employment status or company removes earlier checks, so the record must be verified again.
      </p>
      {error && <div role="alert"><Notice tone="bad"><p>{error}</p></Notice></div>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn" disabled={busy} aria-busy={busy}>{busy ? "Saving" : "Save changes"}</button>
        <button type="button" className="btn-outline" onClick={(event) => closeDialog(event.currentTarget)}>Cancel</button>
      </div>
    </form>
  );
}

const FIELD_NAMES: Record<string, string> = {
  graduate_status: "Training", employment_status: "Employment", company_id: "Company", monthly_salary: "Monthly pay",
  retention_months: "Months in work", feedback_status: "Follow-up", last_feedback_date: "Last follow-up",
};

function describe(field: string, value: string | number | null): string {
  if (value === null) return "none";
  if (typeof value === "number") return field === "monthly_salary" ? formatInr(value) : String(value);
  if (field === "last_feedback_date") return formatDate(value);
  return { ...GRADUATE_LABELS, ...EMPLOYMENT_LABELS, ...FEEDBACK_LABELS }[value] ?? value;
}

function History({ history }: Pick<OutcomeReview, "history">) {
  return (
    <section className="mt-6 border-t border-line pt-4">
      <h3 className="mb-2 font-bold">Change history</h3>
      {history.length === 0 ? (
        <p className="text-sm">No changes have been recorded.</p>
      ) : (
        <ol className="space-y-3 text-sm">
          {history.map((item) => (
            <li key={item.id} className="border border-line p-2.5">
              <p className="font-semibold">
                {formatDateTime(item.created_at)}, {item.changed_by_role === "admin" ? "reviewer" : "employer"} {item.by?.sidh_id ?? "(account removed)"}
              </p>
              <ul className="list-disc pl-5">
                {Object.entries(item.changes).map(([field, { from, to }]) => (
                  <li key={field}>{FIELD_NAMES[field] ?? field}: {describe(field, from)} to {describe(field, to)}</li>
                ))}
              </ul>
              {item.note && <p className="mt-1 break-words">Note: {item.note}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
