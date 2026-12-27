"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SelectField } from "@/components/fields";
import { Notice, StageBadge } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { STAGE_NOTE, VERIFICATION_STAGES, type VerificationStage } from "@/lib/outcomes";
import { PROOF_TYPES } from "@/lib/reference";

interface Props {
  stage: VerificationStage;
  proofs: { id: string; document_type: string; file_name: string; stored: boolean; created_at: string }[];
  storageOn: boolean;
}

export function ProofPanel({ stage, proofs, storageOn }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const current = VERIFICATION_STAGES.indexOf(stage);

  async function attach(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const file = values.get("file");
    if (!(file instanceof File)) return;
    values.set("file_name", file.name);
    // With storage off, the file itself never leaves this device.
    if (!storageOn) values.delete("file");

    setBusy(true);
    const response = await fetch("/api/candidate/proofs", { method: "POST", body: values }).catch(() => null);
    const body = await response?.json().catch(() => null);
    setBusy(false);
    if (response?.ok) {
      form.reset();
      setResult({ ok: true, text: body.file_stored ? "The document was saved." : "The document's name and type were saved." });
      router.refresh();
    } else {
      setResult({ ok: false, text: body?.error ?? "Could not reach the server. Please try again." });
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div>
        <table className="data-table">
          <caption>Verification stage</caption>
          <thead>
            <tr>
              <th scope="col">Stage</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {VERIFICATION_STAGES.map((name, index) => (
              <tr key={name} aria-current={index === current ? "step" : undefined}>
                <th scope="row">{index + 1}. {name}</th>
                <td>{index < current ? "Passed" : index === current ? <StageBadge stage={name} /> : "Not reached"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-sm text-muted">{STAGE_NOTE}</p>
      </div>

      <div className="space-y-4">
        {proofs.length > 0 && (
          <table className="data-table">
            <caption>Documents you attached</caption>
            <thead>
              <tr>
                <th scope="col">Type</th>
                <th scope="col">File</th>
                <th scope="col">Date</th>
              </tr>
            </thead>
            <tbody>
              {proofs.map((proof) => (
                <tr key={proof.id}>
                  <td>{PROOF_TYPES[proof.document_type]}</td>
                  <td className="break-all">
                    {proof.stored ? (
                      <a href={`/api/candidate/proofs/${proof.id}/file`} target="_blank" rel="noreferrer" className="link">
                        {proof.file_name} (opens in a new tab)
                      </a>
                    ) : (
                      `${proof.file_name} (name only)`
                    )}
                  </td>
                  <td>{formatDate(proof.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <form onSubmit={attach} className="space-y-3 border border-line p-4">
          <Notice tone={storageOn ? "neutral" : "warn"} title={storageOn ? "Your file will be saved privately." : "Your file is not uploaded."}>
            <p>{storageOn ? "Only a reviewer can open it. PDF, PNG or JPG, up to 4 MB." : "Only its name and type are saved, because file storage is not set up."}</p>
          </Notice>
          <SelectField label="Document type" name="document_type" options={Object.entries(PROOF_TYPES)} required />
          <label className="block text-sm font-semibold">
            Document
            <input type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" required className="field mt-1 font-normal" />
          </label>
          <button type="submit" className="btn" disabled={busy}>{busy ? "Please wait" : "Attach proof"}</button>
          <div role="status">{result && <Notice tone={result.ok ? "good" : "bad"}><p>{result.text}</p></Notice>}</div>
        </form>
      </div>
    </div>
  );
}
