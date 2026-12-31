import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/ActionButton";
import { SectionTabs } from "@/components/SectionTabs";
import { FactTable, Loading, MilestoneTags, Notice, PageHeading, PortalTag, Section, StageBadge, TableScroll } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { formatNumber, formatSalaryRange } from "@/lib/format";
import { STAGE_NOTE } from "@/lib/outcomes";
import { getHiresToRecord } from "@/lib/outcomeUpdates";
import { getEmployerOverview, getHires } from "@/lib/portalData";
import { EMPLOYMENT_LABELS, JOB_STATUS_LABELS, STATES } from "@/lib/reference";
import { CreateListing } from "./CreateListing";
import { UpdateHire } from "./UpdateHire";

export const metadata: Metadata = { title: "Employer portal" };

export default function EmployerPage() {
  return (
    <>
      <PageHeading title="Employer portal" tag={<PortalTag number="02" />}>Your company, listings and hires.</PageHeading>
      <SectionTabs portal="employer" current="/employer" />
      <Suspense fallback={<Loading label="Loading your company overview" />}>
        <EmployerOverview />
      </Suspense>
    </>
  );
}

async function EmployerOverview() {
  const session = await requirePortalSession("employer");
  const { company, jobs, hires } = await getEmployerOverview(session.company_id);
  if (!session.company_id || !company || !hires) {
    return (
      <Notice tone="warn" title="No company is linked to this login.">
        <p>Company details, job listings and hiring totals will appear once a company is linked.</p>
      </Notice>
    );
  }

  const [recruits, toRecord] = await Promise.all([getHires(session.company_id), company.verified ? getHiresToRecord(session.company_id) : []]);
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
            ["Registration", company.verified ? "Verified" : "Not verified"],
          ]}
        />
        <FactTable
          caption="Outcome totals for hires"
          facts={[
            ["All hires recorded", <span key="n" className="font-mono">{formatNumber(hires.total)}</span>],
            ["Employed", <span key="n" className="font-mono">{formatNumber(hires.employed)}</span>],
            ["Apprentices", <span key="n" className="font-mono">{formatNumber(hires.apprentice)}</span>],
            ["In work 3 months or more", <span key="n" className="font-mono">{formatNumber(hires.retained.months_3)}</span>],
            ["In work 6 months or more", <span key="n" className="font-mono">{formatNumber(hires.retained.months_6)}</span>],
            ["In work 12 months or more", <span key="n" className="font-mono">{formatNumber(hires.retained.months_12)}</span>],
          ]}
        />
      </div>

      <Section title="Your hires">
        {recruits.length === 0 ? (
          <Notice title="No hires are recorded for this company yet." />
        ) : (
          <>
            <p className="mb-2 text-sm text-muted">Contact details are not shown. {STAGE_NOTE}</p>
            <TableScroll label="Your hires">
              <table className="data-table min-w-200">
                <caption>
                  {recruits.length < hires.total ? `The ${recruits.length} hires with the longest service` : "Everyone recorded as hired by your company"}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Status</th>
                    <th scope="col">Milestones</th>
                    <th scope="col">Verification</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recruits.map((hire) => (
                    <tr key={hire.id}>
                      <th scope="row">{hire.profile.full_name}</th>
                      <td>
                        {EMPLOYMENT_LABELS[hire.employment_status] ?? hire.employment_status}
                        <span className="block text-xs text-muted">Months in work: {hire.retention_months}</span>
                      </td>
                      <td><MilestoneTags outcome={hire} /></td>
                      <td><StageBadge stage={hire.stage} /></td>
                      <td>
                        {company.verified ? (
                          <div className="flex flex-wrap gap-2">
                            {hire.stage !== "Employer Confirmed" && hire.stage !== "Verified" && (
                              <ActionButton
                                url="/api/employer/hires"
                                payload={{ candidate_outcome_id: hire.id }}
                                label="Confirm hire"
                                describe={hire.profile.full_name}
                              />
                            )}
                            <UpdateHire
                              hire={{ id: hire.id, name: hire.profile.full_name, updatedAt: hire.updated_at, status: hire.employment_status, months: hire.retention_months }}
                            />
                          </div>
                        ) : (
                          "Available once your company is verified"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          </>
        )}
      </Section>

      {toRecord.length > 0 && (
        <Section title="Selected, not yet recorded as hired">
          <p className="mb-2 text-sm text-muted">You selected these people for a job. Record them once they start work, so their outcome is counted.</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {toRecord.map((person) => (
              <li key={person.id} className="flex flex-wrap items-center justify-between gap-3 border border-line p-3">
                <div>
                  <p className="font-semibold">{person.full_name}</p>
                  <p className="text-sm text-muted">{person.job_title}</p>
                </div>
                <UpdateHire hire={{ id: person.id, name: person.full_name, updatedAt: person.updated_at }} isNew />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Jobs and skilling programs">
        {company.verified ? (
          <CreateListing company={company} />
        ) : (
          <div className="mb-4">
            <Notice tone="warn" title="You can publish jobs and programs once your company is verified.">
              <p><Link href="/employer/verification" className="link">Go to company verification</Link></p>
            </Notice>
          </div>
        )}
        <p className="mb-2 text-sm text-muted">Closing a listing stops new applications. People who already applied stay in Applicants.</p>
        {jobs.length === 0 ? (
          <Notice title="No jobs are listed for this company." />
        ) : (
          <TableScroll label="Your listings">
            <table className="data-table min-w-220">
              <caption>All listings for {company.name}</caption>
              <thead>
                <tr>
                  <th scope="col">Title</th>
                  <th scope="col">Type</th>
                  <th scope="col">Skills</th>
                  <th scope="col">Location</th>
                  <th scope="col">Monthly pay or stipend</th>
                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <th scope="row">{job.title}</th>
                    <td>{job.listing_type === "program" ? "Skilling program" : "Job"}</td>
                    <td>{job.required_skills.join(", ") || "Not listed"}</td>
                    <td>{location(job)}</td>
                    <td className="font-mono">{formatSalaryRange(job.min_salary, job.max_salary)}</td>
                    <td>{JOB_STATUS_LABELS[job.status] ?? job.status}</td>
                    <td>
                      {job.status === "open" || company.verified ? (
                        <ActionButton
                          key={job.status}
                          url={`/api/employer/jobs/${job.id}`}
                          method="PATCH"
                          payload={{ status: job.status === "open" ? "closed" : "open" }}
                          label={`${job.status === "open" ? "Close" : "Reopen"} ${job.listing_type === "program" ? "program" : "job"}`}
                          describe={job.title}
                        />
                      ) : (
                        "Available once verified"
                      )}
                    </td>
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
