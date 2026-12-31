import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionTabs } from "@/components/SectionTabs";
import { Loading, Notice, PageHeading, PortalTag, Section, TableScroll } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { demoIsOn, isDemoId } from "@/lib/demo";
import { formatDateTime } from "@/lib/format";
import { CALL_STATUS_LABELS } from "@/lib/reference";
import { getRecentCalls } from "@/lib/reviewData";
import { OutcomesBrowser } from "./OutcomesBrowser";
import { RefreshButton } from "./RefreshButton";

export const metadata: Metadata = { title: "Follow-up calls" };

export default function OperationsPage() {
  return (
    <>
      <PageHeading title="Follow-up calls" tag={<PortalTag number="03" />}>Find a candidate, call their primary or secondary contact, update their outcome, and check the call log.</PageHeading>
      <SectionTabs portal="admin" current="/admin/operations" />
      <Suspense fallback={<Loading label="Loading outcomes" />}>
        <Operations />
      </Suspense>
    </>
  );
}

async function Operations() {
  const session = await requirePortalSession("admin");
  const calls = await getRecentCalls();
  return (
    <>
      <OutcomesBrowser allowOverride={demoIsOn() && !isDemoId(session.sidh_id)} />
      <Section title="Call log">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-3xl text-sm">
            If the primary contact does not answer, call again and choose the secondary contact. Do not tell a secondary contact why
            you are calling.
          </p>
          <RefreshButton />
        </div>
        {calls.length === 0 ? (
          <Notice title="No calls yet." />
        ) : (
          <TableScroll label="Call log">
            <table className="data-table min-w-250">
              <caption>The latest {calls.length} calls</caption>
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">Candidate</th>
                  <th scope="col">Contact</th>
                  <th scope="col">Number</th>
                  <th scope="col">Status</th>
                  <th scope="col">Notes and message</th>
                </tr>
              </thead>
              <tbody>
                {calls.map((call) => (
                  <tr key={call.id}>
                    <td>{formatDateTime(call.created_at)}</td>
                    <th scope="row">
                      {call.outcome.profile.full_name}
                      <span className="block font-mono text-xs font-normal">{call.outcome.profile.sidh_id}</span>
                    </th>
                    <td>{call.contact_type === "secondary" ? "Secondary" : "Primary"}</td>
                    <td className="font-mono">{call.target_phone}</td>
                    <td>{CALL_STATUS_LABELS[call.status] ?? call.status}</td>
                    <td className="min-w-80 break-words whitespace-pre-line">{call.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </Section>
    </>
  );
}
