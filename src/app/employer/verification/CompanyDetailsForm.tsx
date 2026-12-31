"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { RegistrationFields, SelectField, TextField } from "@/components/fields";
import { Notice } from "@/components/ui";
import { sendJson } from "@/lib/api";
import { SECTORS, STATES } from "@/lib/reference";

interface Props {
  company: { name: string; sector: string; state: string; district: string };
  registration: { type: string; number: string };
  rejected: boolean;
}

export function CompanyDetailsForm({ company, registration, rejected }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    const { ok, body } = await sendJson("/api/employer/company", "PUT", values);
    setBusy(false);
    setResult({ ok, text: ok ? "Your company's details were saved and are waiting for review." : body.error });
    if (ok) router.refresh();
  }

  return (
    <form onSubmit={save} aria-label="Company details" className="space-y-3 border border-line p-4">
      <h2 className="font-bold">Company details</h2>
      <TextField label="Legal name of the company" name="name" defaultValue={company.name} minLength={2} maxLength={120} required />
      <SelectField label="Sector" name="sector" options={SECTORS.map((s) => [s, s])} defaultValue={company.sector} required />
      <SelectField label="State or UT" name="state" options={Object.entries(STATES)} defaultValue={company.state} required />
      <TextField label="District" name="district" defaultValue={company.district} minLength={2} maxLength={60} required />
      <RegistrationFields type={registration.type} number={registration.number} />
      <button type="submit" className="btn" disabled={busy} aria-busy={busy}>{busy ? "Please wait" : rejected ? "Send for review again" : "Save details"}</button>
      <div role="status">{result && <Notice tone={result.ok ? "good" : "bad"}><p>{result.text}</p></Notice>}</div>
    </form>
  );
}
