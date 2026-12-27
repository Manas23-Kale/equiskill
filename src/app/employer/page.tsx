import type { Metadata } from "next";
import { Suspense } from "react";
import { FactTable, Loading, Notice, PageHeading, PortalTag, Section, TableScroll } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { formatNumber, formatSalaryRange } from "@/lib/format";
import { getEmployerOverview } from "@/lib/portalData";
import { JOB_STATUS_LABELS, STATES } from "@/lib/reference";
import { CreateListing } from "./CreateListing";

export const metadata: Metadata = { title: "Employer portal" };

export default function EmployerPage() {
  return (
    <>
      <PageHeading title="Employer portal" tag={<PortalTag number="02" />}>Your company details, job listings and hiring totals.</PageHeading>
      <Suspense fallback={<Loading label="Loading your company overview" />}>
        <EmployerOverview />
      </Suspense>
    </>
  );
}

async function EmployerOverview() {
  const session = await requirePortalSession("employer");
  const { company, jobs, hires } = await getEmployerOverview(session.company_id);
  if (!company || !hires) {
    return (
      <Notice tone="warn" title="No company is linked to this login.">
        <p>Company details, job listings and hiring totals will appear once a company is linked.</p>
      </Notice>
    );
  }

  const location = (row: { district: string; state: string }) => `${row.district}, ${STATES[row.state] ?? row.state}`;
  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <FactTable
          caption="Company details"
          facts={[
            ["Company", company.name],
            ["Sector", company.sector],
            ["Location", location(company)],
            ["Registration", company.verified ? "Verified" : "Not verified: jobs are hidden from the public list"],
          ]}
        />
        <FactTable
          caption="Outcome totals for hires"
          facts={[
            ["All hires recorded", formatNumber(hires.total)],
            ["Employed", formatNumber(hires.employed)],
            ["Apprentices", formatNumber(hires.apprentice)],
            ["In work 3 months or more", formatNumber(hires.retained.months_3)],
            ["In work 6 months or more", formatNumber(hires.retained.months_6)],
            ["In work 12 months or more", formatNumber(hires.retained.months_12)],
          ]}
        />
      </div>
      <p className="mt-2 text-sm text-muted">Totals only. Candidate names and contact details are not shared with employers.</p>

      <Section title="Job listings">
        <CreateListing company={company} />
        {jobs.length === 0 ? (
          <Notice title="No jobs are listed for this company." />
        ) : (
          <TableScroll label="Job listings">
            <table className="data-table min-w-150">
              <caption>All job listings for {company.name}</caption>
              <thead>
                <tr>
                  <th scope="col">Job title</th>
                  <th scope="col">Location</th>
                  <th scope="col">Monthly pay</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <th scope="row">{job.title}</th>
                    <td>{location(job)}</td>
                    <td>{formatSalaryRange(job.min_salary, job.max_salary)}</td>
                    <td>{JOB_STATUS_LABELS[job.status] ?? job.status}</td>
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
