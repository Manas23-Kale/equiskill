import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/ActionButton";
import { ApplicationCounts } from "@/components/ApplicationCounts";
import { SectionTabs } from "@/components/SectionTabs";
import { Loading, Notice, PageHeading, PortalTag, TableScroll } from "@/components/ui";
import { getMyApplications } from "@/lib/applications";
import { requirePortalSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";
import { formatDateTime } from "@/lib/format";
import { APPLICATION_LABELS, STATES } from "@/lib/reference";

export const metadata: Metadata = { title: "My applications" };

export default function ApplicationsPage() {
  return (
    <>
      <PageHeading title="My applications" tag={<PortalTag number="01" />}>Jobs and programs you applied for, and what each employer decided.</PageHeading>
      <SectionTabs portal="candidate" current="/candidate/applications" />
      <Suspense fallback={<Loading label="Loading your applications" />}>
        <Applications />
      </Suspense>
    </>
  );
}

async function Applications() {
  const session = await requirePortalSession("candidate");
  const { data, setup } = await loadOrSetup(() => getMyApplications(session.profile_id));
  if (setup !== null) return <Notice tone="warn" title={setup} />;
  if (data.length === 0) {
    return (
      <Notice title="You have not applied for anything yet.">
        <p><Link href="/candidate/jobs" className="link">Find jobs</Link></p>
      </Notice>
    );
  }

  return (
    <>
      <ApplicationCounts applications={data} />
      <div className="mt-5">
        <TableScroll label="Your applications">
          <table className="data-table min-w-200">
            <caption>Your applications, latest change first</caption>
            <thead>
              <tr>
                <th scope="col">Job or program</th>
                <th scope="col">Location</th>
                <th scope="col">Status</th>
                <th scope="col">History</th>
                <th scope="col">Contact shared</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {data.map(({ id, job, status, share_contact, events }) => (
                <tr key={id}>
                  <th scope="row">
                    {job.title}
                    <span className="block text-xs font-normal">{job.company.name}</span>
                    {job.status !== "open" && <span className="block text-xs font-normal">Closed to new applications</span>}
                  </th>
                  <td>{job.district}, {STATES[job.state] ?? job.state}</td>
                  <td className="font-semibold">{APPLICATION_LABELS[status]}</td>
                  <td>
                    <ol className="space-y-1 text-xs">
                      {events.map((event) => (
                        <li key={event.created_at}>{formatDateTime(event.created_at)}: {APPLICATION_LABELS[event.status]}</li>
                      ))}
                    </ol>
                  </td>
                  <td>{share_contact ? "Yes" : "No"}</td>
                  <td>
                    {status === "withdrawn" ? (
                      "None"
                    ) : (
                      <ActionButton url={`/api/candidate/applications/${id}`} method="DELETE" label="Withdraw" describe={job.title} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </div>
    </>
  );
}
