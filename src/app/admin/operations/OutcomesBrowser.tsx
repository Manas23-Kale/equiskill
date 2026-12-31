"use client";

import { Phone } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { StatusChart } from "@/components/StatusChart";
import { FilterSelect, formQuery } from "@/components/FilterSelect";
import { ErrorNotice, Loading, MilestoneTags, Notice, Section, StageBadge, TableScroll } from "@/components/ui";
import { formatDate, formatInr, formatNumber } from "@/lib/format";
import { STAGE_NOTE, type OutcomeFacts, type VerificationStage } from "@/lib/outcomes";
import { EMPLOYMENT_LABELS, FEEDBACK_LABELS, SECTORS, STATES } from "@/lib/reference";
import { useApi } from "@/lib/useApi";
import { CallDialog, type CallTarget } from "./CallDialog";
import { OutcomeDialog, type OutcomeTarget } from "./OutcomeDialog";

interface OutcomeRow extends OutcomeFacts {
  id: string;
  state: string;
  district: string;
  sector: string;
  training_provider: string;
  feedback_status: string;
  verification_stage: VerificationStage;
  monthly_salary: number | null;
  last_feedback_date: string | null;
  profile: { sidh_id: string; full_name: string; primary_phone: string | null; secondary_phone: string | null };
  company: { name: string; verified: boolean } | null;
}

interface OutcomesResponse {
  rows: OutcomeRow[];
  pagination: { page: number; page_size: number; total: number; total_pages: number };
  kpis: { total: number; employment: Record<string, number>; feedback: Record<string, number> };
}

export function OutcomesBrowser({ allowOverride }: { allowOverride: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const query = params.toString();
  const { data, error, loading, reload } = useApi<OutcomesResponse>(`/api/admin/outcomes?${query}`);
  const [callTarget, setCallTarget] = useState<CallTarget | null>(null);
  const [editing, setEditing] = useState<OutcomeTarget | null>(null);

  const value = (name: string) => params.get(name) ?? "";

  function goToPage(page: number) {
    const next = new URLSearchParams(params);
    next.set("page", String(page));
    router.push(`/admin/operations?${next}`, { scroll: false });
  }

  return (
    <>
      <form
        // Remount on navigation so the fields always match the URL.
        key={query}
        onSubmit={(event) => {
          event.preventDefault();
          router.push(`/admin/operations?${formQuery(event.currentTarget)}`);
        }}
        className="grid items-end gap-3 border border-line bg-panel p-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        <label className="block text-sm font-semibold">
          Name, SIDH ID or email
          <input type="search" name="search" defaultValue={value("search")} maxLength={100} className="field mt-1 font-normal" />
        </label>
        <FilterSelect name="state" label="State or UT" allLabel="All states" options={Object.entries(STATES)} defaultValue={value("state")} />
        <FilterSelect name="sector" label="Sector" allLabel="All sectors" options={SECTORS.map((s) => [s, s])} defaultValue={value("sector")} />
        <FilterSelect name="employment_status" label="Employment status" allLabel="All employment statuses" options={Object.entries(EMPLOYMENT_LABELS)} defaultValue={value("employment_status")} />
        <FilterSelect name="feedback_status" label="Follow-up status" allLabel="All follow-up statuses" options={Object.entries(FEEDBACK_LABELS)} defaultValue={value("feedback_status")} />
        <div className="flex gap-2">
          <button type="submit" className="btn">Apply filters</button>
          <Link href="/admin/operations" className="btn-outline">Clear</Link>
        </div>
      </form>

      <div className="mt-5" aria-busy={loading}>
        {error ? (
          <ErrorNotice message={error} onRetry={reload} />
        ) : !data ? (
          <Loading label="Loading outcomes" />
        ) : (
          <>
            <Figures kpis={data.kpis} />
            <Section title="Candidate outcomes">
              <p role="status" className="mb-2 text-sm">
                {loading ? "Loading outcomes" : `${formatNumber(data.pagination.total)} records match`}
              </p>
              {data.rows.length === 0 ? (
                <Notice title="No records found.">
                  <p>Change or clear the filters and try again.</p>
                </Notice>
              ) : (
                <OutcomesTable rows={data.rows} onCall={setCallTarget} onEdit={setEditing} />
              )}
              <Pagination {...data.pagination} disabled={loading} onPage={goToPage} />
            </Section>
          </>
        )}
      </div>

      {callTarget && <CallDialog target={callTarget} allowOverride={allowOverride} onClose={() => setCallTarget(null)} />}
      {editing && <OutcomeDialog target={editing} onClose={() => setEditing(null)} onSaved={reload} />}
    </>
  );
}

function Figures({ kpis }: { kpis: OutcomesResponse["kpis"] }) {
  const { total, employment, feedback } = kpis;
  const inWork = employment.employed + employment.self_employed + employment.apprentice;
  const share = (count: number) => (total === 0 ? "No records" : `${Math.round((count / total) * 100)}% of records`);
  const cards: [label: string, count: number, note: string][] = [
    ["Records", total, "Matching the filters"],
    ["In work", inWork, share(inWork)],
    ["Unemployed", employment.unemployed, share(employment.unemployed)],
    ["Follow-up pending", feedback.pending, share(feedback.pending)],
    ["No response", feedback.no_response, share(feedback.no_response)],
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {cards.map(([label, count, note]) => (
          <div key={label} className="flex flex-col lift border border-line border-t-4 border-t-link p-3">
            <dt className="text-sm font-semibold">{label}</dt>
            <dd className="font-mono text-2xl font-bold">{formatNumber(count)}</dd>
            <dd className="text-xs text-muted">{note}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <StatusChart title="Records by employment status" labels={EMPLOYMENT_LABELS} counts={employment} />
        <StatusChart title="Records by follow-up status" labels={FEEDBACK_LABELS} counts={feedback} />
      </div>
    </>
  );
}

function OutcomesTable(props: { rows: OutcomeRow[]; onCall: (target: CallTarget) => void; onEdit: (target: OutcomeTarget) => void }) {
  const { rows, onCall, onEdit } = props;
  return (
    <>
      <p className="mb-2 text-sm text-muted">{STAGE_NOTE} Milestones count months in work.</p>
      <TableScroll label="Candidate outcomes">
        <table className="data-table min-w-300">
          <caption>Candidate outcomes, most recently updated first</caption>
          <thead>
            <tr>
              <th scope="col">Candidate</th>
              <th scope="col">Location</th>
              <th scope="col">Sector and training centre</th>
              <th scope="col">Employment</th>
              <th scope="col">Monthly pay</th>
              <th scope="col">Milestones</th>
              <th scope="col">Verification</th>
              <th scope="col">Follow-up</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">
                  {row.profile.full_name}
                  <span className="block font-mono text-xs font-normal whitespace-nowrap">{row.profile.sidh_id}</span>
                </th>
                <td>{row.district}, {STATES[row.state] ?? row.state}</td>
                <td>
                  {row.sector}
                  <span className="block text-xs text-muted">{row.training_provider}</span>
                </td>
                <td>
                  {EMPLOYMENT_LABELS[row.employment_status] ?? row.employment_status}
                  {row.company && <span className="block text-xs text-muted">{row.company.name}</span>}
                </td>
                <td className="font-mono">{formatInr(row.monthly_salary)}</td>
                <td><MilestoneTags outcome={row} /></td>
                <td><StageBadge stage={row.verification_stage} /></td>
                <td>
                  {FEEDBACK_LABELS[row.feedback_status] ?? row.feedback_status}
                  {row.last_feedback_date && <span className="block text-xs text-muted">{formatDate(row.last_feedback_date)}</span>}
                </td>
                <td>
                  <button
                    type="button"
                    className="btn-outline w-40"
                    aria-label={`Trigger follow-up call now for ${row.profile.full_name}, ${row.profile.sidh_id}`}
                    onClick={() =>
                      onCall({
                        outcomeId: row.id,
                        name: row.profile.full_name,
                        sidhId: row.profile.sidh_id,
                        primaryPhone: row.profile.primary_phone,
                        secondaryPhone: row.profile.secondary_phone,
                      })
                    }
                  >
                    <Phone aria-hidden="true" className="size-4 shrink-0" />
                    Trigger Follow-Up Call Now
                  </button>
                  <button
                    type="button"
                    className="btn-outline mt-2 w-40"
                    aria-label={`Update outcome for ${row.profile.full_name}, ${row.profile.sidh_id}`}
                    onClick={() => onEdit({ id: row.id, name: row.profile.full_name, sidhId: row.profile.sidh_id })}
                  >
                    Update outcome
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
    </>
  );
}

function Pagination(props: { page: number; total_pages: number; disabled: boolean; onPage: (page: number) => void }) {
  const { page, total_pages: totalPages, disabled, onPage } = props;
  if (totalPages <= 1 && page === 1) return null;
  return (
    <nav aria-label="Outcome pages" className="mt-3 flex flex-wrap items-center gap-3 text-sm">
      <button
        type="button"
        className="btn-outline"
        disabled={disabled || page <= 1}
        // From a page past the end, go straight back to the last real one.
        onClick={() => onPage(Math.max(1, Math.min(page - 1, totalPages)))}
      >
        Previous
      </button>
      <span>Page {formatNumber(page)} of {formatNumber(totalPages)}</span>
      <button type="button" className="btn-outline" disabled={disabled || page >= totalPages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </nav>
  );
}
