"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ActionButton } from "@/components/ActionButton";
import { SelectField, TextField } from "@/components/fields";
import { Notice, TableScroll } from "@/components/ui";
import { sendForm } from "@/lib/api";
import type { CompanyDocument } from "@/lib/company";
import { formatDate } from "@/lib/format";
import { COMPANY_DOCUMENTS } from "@/lib/reference";

interface Props {
  documents: CompanyDocument[];
  canChange: boolean;
  storageOn: boolean;
  demo: boolean;
}

export function DocumentsPanel({ documents, canChange, storageOn, demo }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    const { ok, body } = await sendForm("/api/employer/documents", new FormData(form), storageOn);
    setBusy(false);
    setResult({ ok, text: ok ? "The document was uploaded." : body.error });
    if (ok) {
      form.reset();
      router.refresh();
    }
  }

  return (
    <section aria-labelledby="documents-heading" className="space-y-3 border border-line p-4">
      <h2 id="documents-heading" className="font-bold">Legal documents</h2>
      <p className="text-sm">Only your company and the reviewers can open these files.</p>
      {documents.length === 0 ? (
        <Notice title="No documents have been added." />
      ) : (
        <TableScroll label="Your legal documents">
          <table className="data-table">
            <caption>Documents added</caption>
            <thead>
              <tr>
                <th scope="col">Document</th>
                <th scope="col">Added</th>
                {canChange && <th scope="col">Action</th>}
              </tr>
            </thead>
            <tbody>
              {documents.map((item) => (
                <tr key={item.id}>
                  <th scope="row">
                    {COMPANY_DOCUMENTS[item.document_type]}
                    <a href={`/api/employer/documents/${item.id}/file`} target="_blank" rel="noopener noreferrer" className="link block text-xs font-normal break-all">
                      {item.file_name} (opens in a new tab)
                    </a>
                  </th>
                  <td>{formatDate(item.created_at)}</td>
                  {canChange && (
                    <td><ActionButton url={`/api/employer/documents/${item.id}`} method="DELETE" label="Delete" describe={item.file_name} /></td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}
      {canChange && !storageOn && (
        <Notice tone="warn" title="Documents cannot be uploaded yet."><p>File storage has not been set up. Please contact the project team.</p></Notice>
      )}
      {canChange && storageOn && (
        <form onSubmit={add} aria-label="Add a legal document" className="space-y-3">
          {demo && (
            <Notice tone="warn" title="This is a demonstration. Do not upload real documents.">
              <p>Anyone using the shared demo employer login can open the demo company&apos;s files.</p>
            </Notice>
          )}
          <SelectField label="Document type" name="document_type" options={Object.entries(COMPANY_DOCUMENTS)} required />
          <TextField label="File (PDF, PNG or JPG, up to 4 MB)" name="file" type="file" accept=".pdf,.png,.jpg,.jpeg" required />
          <button type="submit" className="btn" disabled={busy} aria-busy={busy}>{busy ? "Please wait" : "Upload document"}</button>
          <div role="status">{result && <Notice tone={result.ok ? "good" : "bad"}><p>{result.text}</p></Notice>}</div>
        </form>
      )}
    </section>
  );
}
