import type { Metadata } from "next";
import Form from "next/form";
import { Suspense } from "react";
import { ActionButton } from "@/components/ActionButton";
import { FilterSelect } from "@/components/FilterSelect";
import { MatchNote, MatchScore, ReadinessTag } from "@/components/MatchScore";
import { SectionTabs } from "@/components/SectionTabs";
import { Loading, Notice, PageHeading, PortalTag, TableScroll } from "@/components/ui";
import { getApplicants, type Applicant } from "@/lib/applications";
import { requirePortalSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";
import { formatDateTime } from "@/lib/format";
import { cleanChoice } from "@/lib/input";
import { getEmployerOverview } from "@/lib/portalData";
import { APPLICATION_LABELS, STATES, type ApplicationStatus } from "@/lib/reference";

export const metadata: Metadata = { title: "Applicants" };

const SHOWN: ApplicationStatus[] = ["applied", "in_review", "shortlisted", "selected", "rejected"];
const ACTIONS: [status: ApplicationStatus, label: string][] = [
  ["in_review", "Mark in review"],
  ["shortlisted", "Shortlist"],
  ["selected", "Select"],
  ["rejected", "Reject"],
];

export default function ApplicantsPage({ searchParams }: PageProps<"/employer/applicants">) {
  return (
    <>
      <PageHeading title="Applicants" tag={<PortalTag number="02" />}>People who applied to your listings. They see every status you set.</PageHeading>
      <SectionTabs portal="employer" current="/employer/applicants" />
      <Suspense fallback={<Loading label="Loading applicants" />}>
        <Applicants searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Applicants({ searchParams }: Pick<PageProps<"/employer/applicants">, "searchParams">) {
  const session = await requirePortalSession("employer");
  const companyId = session.company_id;
  const { company } = await getEmployerOverview(companyId);
  if (!companyId || !company) return <Notice tone="warn" title="No company is linked to this login, so it cannot receive applications." />;
  if (!company.verified) return <Notice tone="warn" title="You can receive applications once a reviewer has verified your company." />;

  const status = cleanChoice((await searchParams).status, SHOWN);
  const { data, setup } = await loadOrSetup(() => getApplicants(companyId, status));
  if (setup !== null) return <Notice tone="warn" title={setup} />;

  return (
    <>
      <Form action="/employer/applicants" key={status} className="mb-5 grid items-end gap-3 border border-line bg-panel p-3 sm:grid-cols-[1fr_auto_1fr]">
        <FilterSelect name="status" label="Status" allLabel="All applications" options={SHOWN.map((s) => [s, s === "applied" ? "New" : APPLICATION_LABELS[s]])} defaultValue={status ?? ""} />
        <button type="submit" className="btn">Apply filter</button>
      </Form>
      {data.length === 0 ? (
        <Notice title={status ? "No applications have this status." : "Nobody has applied yet."} />
      ) : (
        <>
        <MatchNote />
        <TableScroll label="Applicants">
          <table className="data-table min-w-300">
            <caption>{data.length === 100 ? "The latest 100 applications" : "Applications, newest first"}</caption>
            <thead>
              <tr>
                <th scope="col">Applicant</th>
                <th scope="col">Applied for</th>
                <th scope="col">Match</th>
                <th scope="col">Skills and background</th>
                <th scope="col">Contact</th>
                <th scope="col">Status</th>
                <th scope="col">Change status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => <ApplicantRow key={row.id} row={row} />)}
            </tbody>
          </table>
        </TableScroll>
        </>
      )}
    </>
  );
}

function ApplicantRow({ row }: { row: Applicant }) {
  const { job, match, details, contact, certificates } = row;
  return (
    <tr>
      <th scope="row">
        {row.full_name}
        <span className="block text-xs font-normal">
          {row.location.district ?? "District not given"}, {STATES[row.location.state ?? ""] ?? "state not given"}
        </span>
        {match && <ReadinessTag score={match.readiness} />}
        {row.unverified && <span className="block text-xs text-warn">Unverified account</span>}
      </th>
      <td>
        {job.title}
        {job.status !== "open" && <span className="block text-xs">Closed to new applications</span>}
        <span className="block text-xs text-muted">{formatDateTime(row.created_at)}</span>
        {row.message && <span className="mt-1 block text-xs break-words">Message: {row.message}</span>}
      </td>
      <td>{match ? <MatchScore match={match} /> : "Not available"}</td>
      <td>
        {details?.skills.join(", ") || "No skills saved"}
        <span className="block text-xs text-muted">{details?.qualification ?? "Qualification not given"}</span>
        {details?.summary && <span className="block text-xs break-words">{details.summary}</span>}
        {certificates && certificates.length > 0 && (
          <span className="block text-xs">Certificates (not checked): {certificates.map(({ title, issuer }) => `${title}, ${issuer}`).join("; ")}</span>
        )}
      </td>
      <td className="break-all">
        {contact ? (
          <>
            {contact.email}
            <span className="block">{contact.phone}</span>
          </>
        ) : (
          <span className="whitespace-nowrap">Not shared</span>
        )}
      </td>
      <td className="font-semibold">{row.status === "applied" ? "New" : APPLICATION_LABELS[row.status]}</td>
      <td>
        <div className="flex flex-wrap gap-2">
          {ACTIONS.filter(([status]) => status !== row.status).map(([status, label]) => (
            <ActionButton key={status} url={`/api/employer/applications/${row.id}`} method="PATCH" payload={{ status }} label={label} describe={`${row.full_name}, ${job.title}`} />
          ))}
        </div>
      </td>
    </tr>
  );
}
