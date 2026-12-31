import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { FilterSelect } from "@/components/FilterSelect";
import { SectionTabs } from "@/components/SectionTabs";
import { SkillInsights } from "@/components/SkillInsights";
import { StatusChart } from "@/components/StatusChart";
import { Loading, Notice, PageHeading, PortalTag, Section, TableScroll } from "@/components/ui";
import { getAnalytics, type Analytics } from "@/lib/analytics";
import { requirePortalSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";
import { formatNumber } from "@/lib/format";
import { cleanSector, cleanState } from "@/lib/input";
import { STAGE_NOTE, VERIFICATION_STAGES } from "@/lib/outcomes";
import { SECTORS, STATES } from "@/lib/reference";

export const metadata: Metadata = { title: "Reviewer portal" };

const FUNNEL_LABELS = {
  enrolled: "Enrolled",
  graduated: "Graduated",
  placed: "Found work",
  months_3: "3 months in work",
  months_6: "6 months in work",
  months_12: "12 months in work",
};

const percent = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <>
      <PageHeading title="Reviewer portal" tag={<PortalTag number="03" />}>Outcomes, retention and skill gaps across states and sectors.</PageHeading>
      <SectionTabs portal="admin" current="/admin" />
      <Suspense fallback={<Loading label="Loading monitoring figures" />}>
        <Monitoring searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Monitoring({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  await requirePortalSession("admin");
  const params = await searchParams;
  const state = cleanState(params.state);
  const sector = cleanSector(params.sector);
  const { data, setup } = await loadOrSetup(() => getAnalytics(state, sector));

  return (
    <>
      <Form action="/admin" key={`${state}|${sector}`} className="mb-5 grid items-end gap-3 border border-line bg-panel p-3 sm:grid-cols-[1fr_1fr_auto]">
        <FilterSelect name="state" label="State or UT" allLabel="All states" options={Object.entries(STATES)} defaultValue={state ?? ""} />
        <FilterSelect name="sector" label="Sector" allLabel="All sectors" options={SECTORS.map((s) => [s, s])} defaultValue={sector ?? ""} />
        <div className="flex gap-2">
          <button type="submit" className="btn">Apply filters</button>
          <Link href="/admin" className="btn-outline">Clear</Link>
        </div>
      </Form>
      {setup !== null ? (
        <Notice tone="warn" title={setup} />
      ) : data.total === 0 ? (
        <Notice title="No records found."><p>Change or clear the filters.</p></Notice>
      ) : (
        <Figures data={data} />
      )}
      {setup === null && (
        <>
          <SkillInsights sector={sector} />
          {state && <p className="mt-2 text-sm text-muted">Skill figures cover all states.</p>}
        </>
      )}
    </>
  );
}

function Figures({ data }: { data: Analytics }) {
  const { funnel, regions, stages } = data;
  const placedRegions = regions.filter((row) => row.placed > 0);
  const checked = stages["Employer Confirmed"] + stages.Verified;
  const cards: [label: string, value: string, note: string][] = [
    ["Records", formatNumber(data.total), "Matching the filters"],
    ["In work now", `${percent(data.working, data.total)}%`, `${formatNumber(data.working)} records`],
    ["Graduates who found work", `${percent(funnel.placed, funnel.graduated)}%`, `${formatNumber(funnel.placed)} of ${formatNumber(funnel.graduated)}`],
    ["Reached 6 months", `${percent(funnel.months_6, funnel.placed)}%`, "Of graduates who found work"],
    ["Confirmed or verified", `${percent(checked, data.total)}%`, `${formatNumber(checked)} records`],
  ];

  return (
    <>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {cards.map(([label, value, note]) => (
          <div key={label} className="flex flex-col border border-line border-t-4 border-t-link p-3">
            <dt className="text-sm font-semibold">{label}</dt>
            <dd className="font-mono text-2xl font-bold">{value}</dd>
            <dd className="text-xs text-muted">{note}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <StatusChart title="From enrolment to 12 months in work" labels={FUNNEL_LABELS} counts={funnel} headings={["Step", "People"]} />
        <StatusChart
          title="Records by verification stage"
          labels={Object.fromEntries(VERIFICATION_STAGES.map((stage) => [stage, stage]))}
          counts={stages}
          headings={["Stage", "Records"]}
        />
      </div>
      <p className="mt-2 text-sm text-muted">
        After enrolment, each step counts graduates only. Recent hires have not had time to reach later milestones. {STAGE_NOTE}
      </p>

      {regions.length > 0 && (
        <Section title="Retention by state">
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <StatusChart
              title="Share of placed graduates who reached 6 months in work"
              labels={Object.fromEntries(placedRegions.map((row) => [row.state, STATES[row.state] ?? row.state]))}
              counts={Object.fromEntries(placedRegions.map((row) => [row.state, percent(row.months_6, row.placed)]))}
              headings={["State", "Reached 6 months"]}
              percent
            />
            <TableScroll label="Retention by state">
              <table className="data-table min-w-140">
                <caption>Graduates by state</caption>
                <thead>
                  <tr>
                    <th scope="col">State</th>
                    <th scope="col">Graduates</th>
                    <th scope="col">Found work</th>
                    <th scope="col">3 months</th>
                    <th scope="col">6 months</th>
                    <th scope="col">12 months</th>
                  </tr>
                </thead>
                <tbody>
                  {regions.map((row) => (
                    <tr key={row.state}>
                      <th scope="row">{STATES[row.state] ?? row.state}</th>
                      <td className="font-mono">{formatNumber(row.graduates)}</td>
                      <td className="font-mono">{formatNumber(row.placed)}</td>
                      <td className="font-mono">{formatNumber(row.months_3)}</td>
                      <td className="font-mono">{formatNumber(row.months_6)}</td>
                      <td className="font-mono">{formatNumber(row.months_12)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          </div>
        </Section>
      )}
    </>
  );
}
