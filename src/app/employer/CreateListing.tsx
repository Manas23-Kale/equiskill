"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Notice } from "@/components/ui";
import { sendJson } from "@/lib/api";
import { SECTORS, STATES } from "@/lib/reference";

interface Props {
  company: { sector: string; state: string; district: string; verified: boolean };
}

export function CreateListing({ company }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const { ok, body } = await sendJson("/api/employer/jobs", "POST", {
      ...Object.fromEntries(form),
      min_salary: Number(form.get("min_salary")),
      max_salary: Number(form.get("max_salary")),
      required_skills: String(form.get("required_skills")).split(/[\n,]/).map((skill) => skill.trim()).filter(Boolean),
    });
    setBusy(false);
    if (ok) {
      setOpen(false);
      setResult({ ok, text: `"${body.job.title}" was added.${company.verified ? "" : " It stays hidden from the public list until your company is verified."}` });
      router.refresh();
    } else {
      setResult({ ok, text: body.error });
    }
  }

  const label = "block text-sm font-semibold";
  const field = "field mt-1 font-normal";
  return (
    <div className="mb-4 space-y-3">
      <button
        type="button"
        className="btn"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          setResult(null);
        }}
      >
        + Create Job / Skilling Program
      </button>
      {open && (
        <form onSubmit={create} aria-label="Create a listing" className="grid gap-3 border border-line bg-panel p-4 sm:grid-cols-2">
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-semibold">Listing type</legend>
            <div className="flex flex-wrap gap-x-6">
              <label className="flex min-h-9 items-center gap-2 text-sm">
                <input type="radio" name="listing_type" value="job" defaultChecked /> Job
              </label>
              <label className="flex min-h-9 items-center gap-2 text-sm">
                <input type="radio" name="listing_type" value="program" /> Skilling program
              </label>
            </div>
          </fieldset>
          <label className={label}>
            Title
            <input name="title" className={field} minLength={3} maxLength={100} required />
          </label>
          <label className={label}>
            Sector
            <select name="sector" className={field} defaultValue={company.sector} required>
              {SECTORS.map((sector) => <option key={sector}>{sector}</option>)}
            </select>
          </label>
          <label className={label}>
            State or UT
            <select name="state" className={field} defaultValue={company.state} required>
              {Object.entries(STATES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </select>
          </label>
          <label className={label}>
            District
            <input name="district" className={field} defaultValue={company.district} minLength={2} maxLength={60} required />
          </label>
          <label className={label}>
            Minimum monthly pay or stipend (₹)
            <input name="min_salary" type="number" className={field} min={0} max={1000000} step={1} required />
          </label>
          <label className={label}>
            Maximum monthly pay or stipend (₹)
            <input name="max_salary" type="number" className={field} min={0} max={1000000} step={1} required />
          </label>
          <label className={`${label} sm:col-span-2`}>
            Skills needed, or taught by a program (separate with commas)
            <input name="required_skills" className={field} maxLength={600} />
          </label>
          <label className={`${label} sm:col-span-2`}>
            Description (optional)
            <textarea name="description" rows={3} className={field} maxLength={1000} />
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="submit" className="btn" disabled={busy}>{busy ? "Please wait" : "Create listing"}</button>
            <button type="button" className="btn-outline" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
      <div role="status">{result && <Notice tone={result.ok ? "good" : "bad"}><p>{result.text}</p></Notice>}</div>
    </div>
  );
}
