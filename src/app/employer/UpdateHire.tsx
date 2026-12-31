"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SelectField, TextField } from "@/components/fields";
import { closeDialog, FormDialog } from "@/components/FormDialog";
import { Notice } from "@/components/ui";
import { sendJson } from "@/lib/api";
import { MAX_MONTHLY_PAY, MAX_MONTHS_IN_WORK } from "@/lib/reference";

interface Props {
  hire: { id: string; name: string; updatedAt: string; status?: string; months?: number };
  /** For someone selected for a job, who is not recorded as a hire yet. */
  isNew?: boolean;
}

export function UpdateHire({ hire, isNew }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = isNew ? "Record as hired" : "Update";
  const statuses: [string, string][] = [["employed", "Employed here"], ["apprentice", "Apprentice here"]];
  if (!isNew) statuses.push(["unemployed", "No longer works here"]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const pay = String(form.get("monthly_salary") ?? "").trim();
    setBusy(true);
    setError(null);
    const { ok, body } = await sendJson("/api/employer/hires", "PATCH", {
      candidate_outcome_id: hire.id,
      seen: hire.updatedAt,
      employment_status: form.get("employment_status"),
      retention_months: Number(form.get("retention_months")),
      ...(pay && { monthly_salary: Number(pay) }),
      note: form.get("note"),
    });
    setBusy(false);
    if (!ok) return setError(body.error);
    closeDialog(element);
    router.refresh();
  }

  return (
    <>
      <button type="button" className="btn-outline" aria-label={`${label}: ${hire.name}`} onClick={() => { setError(null); setOpen(true); }}>{label}</button>
      {open && (
        <FormDialog title={isNew ? "Record as hired" : "Update hire"} subtitle={hire.name} onClose={() => setOpen(false)}>
          <form onSubmit={save} className="space-y-4">
            <SelectField label="Status" name="employment_status" options={statuses} defaultValue={statuses.some(([value]) => value === hire.status) ? hire.status : ""} required />
            <TextField label="Months worked at your company" name="retention_months" type="number" min={0} max={MAX_MONTHS_IN_WORK} step={1} defaultValue={hire.months ?? 0} required />
            <TextField label="Monthly pay in rupees (optional)" name="monthly_salary" type="number" min={0} max={MAX_MONTHLY_PAY} step={1} />
            <p className="text-sm text-muted">Recorded pay is not shown here. Leave this blank to keep it as it is.</p>
            <TextField label="Note for reviewers (optional)" name="note" maxLength={300} />
            {error && <div role="alert"><Notice tone="bad"><p>{error}</p></Notice></div>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn" disabled={busy} aria-busy={busy}>{busy ? "Saving" : "Save"}</button>
              <button type="button" className="btn-outline" onClick={(event) => closeDialog(event.currentTarget)}>Cancel</button>
            </div>
          </form>
        </FormDialog>
      )}
    </>
  );
}
