import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CourseLink } from "@/components/CourseLink";
import { SectionTabs } from "@/components/SectionTabs";
import { SectorFilter, SkillInsights } from "@/components/SkillInsights";
import { StatusChart } from "@/components/StatusChart";
import { Loading, Notice, PageHeading, PortalTag, Section, TableScroll } from "@/components/ui";
import { getEmployerInsights } from "@/lib/analytics";
import { requirePortalSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";
import { formatNumber } from "@/lib/format";
import { cleanSector } from "@/lib/input";
import { getEmployerOverview } from "@/lib/portalData";
import { APPLICATION_LABELS } from "@/lib/reference";

export const metadata: Metadata = { title: "Reports and skill insights" };

const TOP_SKILLS = 8;

export default function EmployerInsightsPage({ searchParams }: PageProps<"/employer/insights">) {
  return (
    <>
      <PageHeading title="Reports and skill insights" tag={<PortalTag number="02" />}>
        Your hires, your workforce&apos;s skills, and where candidates fall short of what you need.
      </PageHeading>
      <SectionTabs portal="employer" current="/employer/insights" />
      <Suspense fallback={<Loading label="Loading your reports" />}>
        <CompanyReports />
      </Suspense>
      <Suspense fallback={<Loading label="Loading demand across all employers" />}>
        <Market searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const bySkill = (rows: [skill: string, value: number][]) => ({
  labels: Object.fromEntries(rows.map(([skill]) => [skill, skill])),
  counts: Object.fromEntries(rows),
});

async function CompanyReports() {
  const session = await requirePortalSession("employer");
  const companyId = session.company_id;
  const { company, hires } = await getEmployerOverview(companyId);
  if (!companyId || !company || !hires) return <Notice tone="warn" title="No company is linked to this login, so there is nothing to report." />;
  const { data, setup } = await loadOrSetup(() => getEmployerInsights(companyId));
  if (setup !== null) return <Notice tone="warn" title={setup} />;

  const statuses = Object.fromEntries(Object.entries(APPLICATION_LABELS).filter(([status]) => status !== "withdrawn"));
  const gaps = data.needs.filter((need) => need.gap !== null && need.gap > 0);
  return (
    <>
      <Section title="Employment report">
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <StatusChart
            title="Hires still in work, by milestone"
            labels={{ total: "All hires", months_3: "3 months or more", months_6: "6 months or more", months_12: "12 months or more" }}
            counts={{ total: hires.total, ...hires.retained }}
            headings={["Milestone", "Hires"]}
          />
          <StatusChart title="Applications by status" labels={statuses} counts={data.applications} headings={["Status", "Applications"]} />
        </div>
      </Section>

      <Section title="Skills of your current workforce">
        {data.workforce === null ? (
          <Notice title="Not enough data to show this.">
            <p>
              {formatNumber(data.staff_with_skills)} of your {formatNumber(data.staff)} current workers have saved skills. At least 5 are needed,
              to protect individual workers.
            </p>
          </Notice>
        ) : (
          <>
            <p className="mb-3 text-sm">From the {formatNumber(data.staff_with_skills)} of your {formatNumber(data.staff)} current workers who saved their skills.</p>
            <StatusChart
              title="Most common skills"
              {...bySkill(data.workforce.slice(0, TOP_SKILLS).map((row) => [row.skill, row.people]))}
              headings={["Skill", "Workers"]}
            />
          </>
        )}
      </Section>

      <Section title="Skill gaps in your open jobs">
        <p className="mb-3 max-w-3xl text-sm">
          The gap is the share of your open jobs ({formatNumber(data.open_jobs)}) that ask for a skill, minus the share of candidates in that
          sector who list it.
        </p>
        {data.needs.length === 0 ? (
          <Notice title="None of your open jobs list the skills they need." />
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            {gaps.length > 0 ? (
              <StatusChart
                title="Largest gaps, in percentage points"
                {...bySkill(gaps.slice(0, TOP_SKILLS).map((need) => [need.skill, need.gap ?? 0]))}
                headings={["Skill", "Gap"]}
                percent
              />
            ) : (
              <Notice title="No gaps found in the skills that can be compared." />
            )}
            <TableScroll label="Demand, supply and recommended training">
              <table className="data-table min-w-140">
                <caption>Demand, supply and recommended training</caption>
                <thead>
                  <tr>
                    <th scope="col">Skill</th>
                    <th scope="col">Your open jobs asking</th>
                    <th scope="col">Candidates with it</th>
                    <th scope="col">Recommended training</th>
                  </tr>
                </thead>
                <tbody>
                  {data.needs.map((need) => (
                    <tr key={need.skill}>
                      <th scope="row">{need.skill}</th>
                      <td>{need.jobs} ({need.demand}%)</td>
                      <td>{need.supply === null ? "Too few profiles" : `${need.supply}%`}</td>
                      <td>
                        {need.gap !== null && need.gap <= 0 ? (
                          "None needed: enough candidates have it"
                        ) : need.courses.length > 0 ? (
                          need.courses.slice(0, 3).map((course) => (
                            <span key={course.id} className="block">{course.title}: <CourseLink url={course.url} title={course.title} /></span>
                          ))
                        ) : (
                          <>No course teaches this yet. <Link href={`/employer/courses?skill=${encodeURIComponent(need.skill)}`} className="link">Launch one</Link></>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          </div>
        )}
      </Section>
    </>
  );
}

async function Market({ searchParams }: Pick<PageProps<"/employer/insights">, "searchParams">) {
  await requirePortalSession("employer");
  const sector = cleanSector((await searchParams).sector);
  return (
    <Section title="Across all employers">
      <SectorFilter action="/employer/insights" sector={sector} />
      <SkillInsights sector={sector} />
    </Section>
  );
}
