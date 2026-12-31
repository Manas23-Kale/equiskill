"use client";

import { FileDown } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { formQuery } from "@/components/FilterSelect";
import { Notice } from "@/components/ui";
import type { FilterOptions } from "@/lib/reports/filters";
import { REPORT_TYPES } from "@/lib/reports/reportTypes";
import { FilterFields, type FilterValues } from "./FilterFields";

/** Chooses a report and downloads it. The filters start as the ones in use on the page. */
export function ReportDialog({ options, values }: { options: FilterOptions; values: FilterValues }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "good" | "bad"; text: string } | null>(null);

  async function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = formQuery(event.currentTarget);
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/reports?${query}`);
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setMessage({ tone: "bad", text: body?.error ?? "The report could not be made. Please try again." });
        return;
      }
      const name = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "report.pdf";
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setMessage({ tone: "good", text: `${name} was downloaded.` });
    } catch {
      setMessage({ tone: "bad", text: "Could not reach the server. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn-accent" onClick={() => { setMessage(null); dialog.current?.showModal(); }}>
        <FileDown aria-hidden="true" className="size-4" />
        Generate PDF report
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="report-title"
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto border-2 border-link bg-page p-4 text-ink backdrop:bg-black/60"
      >
        <h2 id="report-title" className="mb-3 text-lg font-bold">Generate PDF report</h2>
        {/* A new set of page filters restarts the form with them. */}
        <form key={JSON.stringify(values)} onSubmit={download} className="space-y-4">
          <label className="block text-sm font-semibold">
            Report
            <select name="type" className="field mt-1 font-normal">
              {Object.entries(REPORT_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <fieldset className="border border-line p-3">
            <legend className="px-1 text-sm font-semibold">What it covers</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <FilterFields options={options} values={values} />
            </div>
          </fieldset>
          <p className="text-sm text-muted">The report has totals only, without names or contact details. Figures about fewer than 5 people are hidden.</p>
          <div role="status">{message && <Notice tone={message.tone}><p className="break-words">{message.text}</p></Notice>}</div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn" disabled={busy} aria-busy={busy}>{busy ? "Making the report" : "Download PDF"}</button>
            <button type="button" className="btn-outline" onClick={() => dialog.current?.close()}>Close</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
