"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ActionButton } from "@/components/ActionButton";
import { TextField } from "@/components/fields";
import { Notice, TableScroll } from "@/components/ui";
import { sendForm } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Certificate } from "@/lib/portalData";

interface Props {
  certificates: (Omit<Certificate, "storage_path"> & { stored: boolean })[];
  storageOn: boolean;
}

export function CertificatesPanel({ certificates, storageOn }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    const { ok, body } = await sendForm("/api/candidate/certificates", new FormData(form), storageOn);
    setBusy(false);
    setResult({ ok, text: ok ? "The certificate was added." : body.error });
    if (ok) {
      form.reset();
      router.refresh();
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
      {certificates.length === 0 ? (
        <Notice title="You have not added any certificates." />
      ) : (
        <TableScroll label="Your certificates">
          <table className="data-table min-w-120">
            <caption>Your certificates</caption>
            <thead>
              <tr>
                <th scope="col">Certificate</th>
                <th scope="col">Issued by</th>
                <th scope="col">Date</th>
                <th scope="col">File</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {certificates.map((item) => (
                <tr key={item.id}>
                  <th scope="row">{item.title}</th>
                  <td>{item.issuer}</td>
                  <td>{item.issued_on ? formatDate(item.issued_on) : "Not given"}</td>
                  <td className="break-all">
                    {item.stored ? (
                      <a href={`/api/candidate/certificates/${item.id}/file`} target="_blank" rel="noreferrer" className="link">
                        {item.file_name} (opens in a new tab)
                      </a>
                    ) : item.file_name ? (
                      `${item.file_name} (name only)`
                    ) : (
                      "None"
                    )}
                  </td>
                  <td><ActionButton url={`/api/candidate/certificates/${item.id}`} method="DELETE" label="Delete" describe={item.title} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}
      <form onSubmit={add} aria-label="Add a certificate" className="space-y-3 border border-line p-4">
        <TextField label="Certificate name" name="title" minLength={2} maxLength={120} required />
        <TextField label="Issued by" name="issuer" minLength={2} maxLength={120} required />
        <TextField label="Date of issue (optional)" name="issued_on" type="date" min="1950-01-01" />
        <TextField label="File (optional)" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png" />
        <p className="text-sm text-muted">
          {storageOn
            ? "PDF, PNG or JPG, up to 4 MB. Only you can open the file."
            : "File upload is not open yet, so only the file's name is saved. The file stays on this device."}
        </p>
        <p className="text-sm text-muted">Certificates you add are not checked by EquiSkill.</p>
        <button type="submit" className="btn" disabled={busy} aria-busy={busy}>{busy ? "Please wait" : "Add certificate"}</button>
        <div role="status">{result && <Notice tone={result.ok ? "good" : "bad"}><p>{result.text}</p></Notice>}</div>
      </form>
    </div>
  );
}
