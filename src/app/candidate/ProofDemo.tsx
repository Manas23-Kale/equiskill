"use client";

import { useState } from "react";
import { Notice, StageBadge } from "@/components/ui";
import { STAGE_NOTE, VERIFICATION_STAGES, type VerificationStage } from "@/lib/outcomes";

const DOCUMENT_TYPES = ["Offer letter", "Salary slip", "Employer certificate"];

/** Shows how attaching proof would look. Only the file's name is read, and nothing is sent or saved. */
export function ProofDemo({ recordedStage }: { recordedStage: VerificationStage }) {
  const [documentType, setDocumentType] = useState(DOCUMENT_TYPES[0]);
  const [fileName, setFileName] = useState("");
  const [attached, setAttached] = useState<{ type: string; name: string } | null>(null);

  // Attaching proof can move a record forward to stage 2, never back.
  const stage = attached && recordedStage === "Self-Reported" ? "Proof Attached" : recordedStage;
  const current = VERIFICATION_STAGES.indexOf(stage);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div>
        <table className="data-table">
          <caption>Verification stage (illustrative)</caption>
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
                <td>{index < current ? "Done" : index === current ? <StageBadge stage={name} /> : "Not started"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-sm text-muted">{STAGE_NOTE}</p>
      </div>

      <form
        className="space-y-3 border border-line p-4"
        onSubmit={(event) => {
          event.preventDefault();
          setAttached({ type: documentType, name: fileName });
        }}
      >
        <Notice tone="warn" title="Demo only: your file is not uploaded.">
          <p>Only the file name is shown here. It disappears when you leave this page.</p>
        </Notice>
        <label className="block text-sm font-semibold">
          Document type
          <select className="field mt-1 font-normal" value={documentType} onChange={(event) => setDocumentType(event.target.value)}>
            {DOCUMENT_TYPES.map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Document
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            required
            className="field mt-1 font-normal"
            onChange={(event) => setFileName(event.target.files?.[0]?.name ?? "")}
          />
        </label>
        <button type="submit" className="btn">Attach in demo</button>
        <div role="status">
          {attached && (
            <p className="text-sm break-words">
              Shown as attached: <strong>{attached.type}</strong>, {attached.name}. Nothing was saved.
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
