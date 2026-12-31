import Form from "next/form";
import Link from "next/link";
import { CourseLink } from "@/components/CourseLink";
import { FilterSelect } from "@/components/FilterSelect";
import { StatusChart } from "@/components/StatusChart";
import { Notice, Section, TableScroll } from "@/components/ui";
import { getSkillInsights } from "@/lib/analytics";
import { loadOrSetup } from "@/lib/database";
import { formatNumber } from "@/lib/format";
import { SECTORS } from "@/lib/reference";

const TOP_GAPS = 8;

/** Sector demand, lagging skills and course suggestions. Uses totals only, so any portal may show it. */
export async function SkillInsights({ sector }: { sector: string | null }) {
  const { data, setup } = await loadOrSetup(() => getSkillInsights(sector));
  if (setup !== null) return <Notice tone="warn" title={setup} />;
  const { demand, gaps } = data;
  const lagging = gaps.filter((row) => row.gap > 0).slice(0, TOP_GAPS);
  const name = (row: { sector: string; skill: string }) => (sector ? row.skill : `${row.skill} (${row.sector})`);

  return (
    <>
      <Section title="Lagging skills">
        <p className="mb-3 max-w-3xl text-sm">
          The gap is the share of open jobs that ask for a skill, minus the share of candidates in that sector who list it. Both come
          from records on this site, not from a labour market survey.
        </p>
        {lagging.length === 0 ? (
          <Notice title="No skill gaps to show."><p>More listings with skills, or at least 5 candidate profiles in a sector, are needed.</p></Notice>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <StatusChart
              title="Largest gaps, in percentage points"
              labels={Object.fromEntries(lagging.map((row) => [`${row.sector}|${row.skill}`, row.skill]))}
              counts={Object.fromEntries(lagging.map((row) => [`${row.sector}|${row.skill}`, row.gap]))}
              headings={["Skill", "Gap"]}
              percent
            />
            <TableScroll label="Lagging skills and suggested courses">
              <table className="data-table min-w-140">
                <caption>Suggested courses for these gaps</caption>
                <thead>
                  <tr>
                    <th scope="col">Skill</th>
                    <th scope="col">Jobs asking</th>
                    <th scope="col">Candidates with it</th>
                    <th scope="col">Suggestion</th>
                  </tr>
                </thead>
                <tbody>
                  {lagging.map((row) => (
                    <tr key={name(row)}>
                      <th scope="row">{name(row)}</th>
                      <td>{row.demand_pct}%</td>
                      <td>{row.supply_pct}%</td>
                      <td>
                        {row.courses.slice(0, 3).map((course) => (
                          <span key={course.id} className="block">{course.title}: <CourseLink url={course.url} title={course.title} /></span>
                        ))}
                        {row.open_programs > 0 ? (
                          <Link href={`/jobs?sector=${encodeURIComponent(row.sector)}`} className="link">
                            View open programs ({formatNumber(row.open_programs)})
                          </Link>
                        ) : (
                          row.courses.length === 0 && "New course needed: nothing open teaches this"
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

      <Section title="Demand by sector">
        <TableScroll label="Demand by sector">
          <table className="data-table min-w-120">
            <caption>Open listings and people looking for work</caption>
            <thead>
              <tr>
                <th scope="col">Sector</th>
                <th scope="col">Open jobs</th>
                <th scope="col">Open skilling programs</th>
                <th scope="col">Unemployed candidates</th>
              </tr>
            </thead>
            <tbody>
              {demand.filter((row) => !sector || row.sector === sector).map((row) => (
                <tr key={row.sector}>
                  <th scope="row">{row.sector}</th>
                  <td className="font-mono">{formatNumber(row.open_jobs)}</td>
                  <td className="font-mono">{formatNumber(row.open_programs)}</td>
                  <td className="font-mono">{formatNumber(row.job_seekers)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </Section>
    </>
  );
}

/** Sector filter for pages that show only the insights. */
export function SectorFilter({ action, sector }: { action: string; sector: string | null }) {
  return (
    <Form action={action} key={sector} className="grid items-end gap-3 border border-line bg-panel p-3 sm:grid-cols-[1fr_auto_1fr]">
      <FilterSelect name="sector" label="Sector" allLabel="All sectors" options={SECTORS.map((s) => [s, s])} defaultValue={sector ?? ""} />
      <button type="submit" className="btn">Apply filter</button>
    </Form>
  );
}
