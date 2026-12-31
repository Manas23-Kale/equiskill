import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { PortalHeader } from "@/components/PortalHeader";
import { Loading, Notice } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";
import { DATA_NOTES } from "@/lib/reports/blocks";
import { getFilterOptions } from "@/lib/reports/filters";
import { ANALYTICS_SETUP } from "@/lib/reports/respond";
import { FILTER_NAMES, FilterFields, type FilterValues } from "./FilterFields";
import { ModuleView } from "./ModuleView";
import { Recommendations } from "./Recommendations";
import { ReportDialog } from "./ReportDialog";

export const metadata: Metadata = { title: "Analytics and reports" };

const MODULES: Record<string, string> = {
  overview: "Overview",
  program: "Program impact",
  cohorts: "Cohorts",
  courses: "Course providers",
  skills: "Skill gaps",
  employment: "Employment",
  outcomes: "Outcomes",
  recommendations: "Recommendations",
};

export default function AnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  return (
    <>
      <PortalHeader portal="admin" current="/admin/analytics" />
      <Suspense fallback={<Loading label="Loading filters" />}>
        <Analytics searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Analytics({ searchParams }: Pick<PageProps<"/admin/analytics">, "searchParams">) {
  await requirePortalSession("admin");
  const params = await searchParams;
  const { data: options, setup } = await loadOrSetup(getFilterOptions);
  if (setup !== null) return <Notice tone="warn" title={ANALYTICS_SETUP} />;

  const values: FilterValues = {};
  for (const name of FILTER_NAMES) {
    const value = params[name];
    if (typeof value === "string" && value) values[name] = value;
  }
  const filters = new URLSearchParams(values);
  const view = typeof params.view === "string" && Object.hasOwn(MODULES, params.view) ? params.view : "overview";
  const linkTo = (name: string) => `/admin/analytics?${new URLSearchParams({ ...values, view: name })}`;

  return (
    <>
      <Form action="/admin/analytics" key={filters.toString()} aria-label="Filters" className="mb-3 border border-line bg-panel p-3">
        <input type="hidden" name="view" value={view} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FilterFields options={options} values={values} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" className="btn">Apply filters</button>
          <Link href={`/admin/analytics?view=${view}`} className="btn-outline">Clear</Link>
        </div>
        <details className="mt-3 text-sm">
          <summary className="link w-fit cursor-pointer">How the filters work</summary>
          <ul className="mt-2 max-w-4xl list-disc space-y-1 pl-5">
            <li>Dates pick learners by when their record began, applications by when they were sent, and jobs that were open at any time in the dates. Status, skills and pay are as they are today. From and To dates replace the year and month.</li>
            <li>Job seekers and skill supply count everyone registered by the end of the dates.</li>
            <li>A company picks its jobs, its applications and the learners recorded as its hires. Placement rates then say little, because nearly all of them found work.</li>
            <li>A program or course picks its learners, and jobs that ask for a skill it teaches. A training provider picks its learners only.</li>
          </ul>
        </details>
      </Form>
      <div className="mb-5"><ReportDialog options={options} values={values} /></div>

      <details className="mb-5 border border-l-4 border-warn bg-panel p-3 text-sm" open>
        <summary className="w-fit cursor-pointer font-semibold">Limits of these figures</summary>
        <ul className="mt-2 max-w-4xl list-disc space-y-1 pl-5">
          {DATA_NOTES.map((note) => <li key={note}>{note}</li>)}
        </ul>
      </details>

      <nav aria-label="Analysis" className="mb-5 rounded-lg border border-line p-2">
        <ul className="flex flex-wrap gap-1">
          {Object.entries(MODULES).map(([name, label]) => (
            <li key={name}>
              <Link href={linkTo(name)} scroll={false} aria-current={name === view ? "page" : undefined}
                className={`flex min-h-10 items-center rounded-full border px-4 py-2 text-sm font-semibold pointer-coarse:min-h-11 motion-safe:transition-colors motion-safe:duration-200 ${name === view ? "border-link bg-navy text-on-navy forced-colors:underline" : "border-transparent text-link hover:border-link hover:bg-ticker"}`}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {view === "recommendations" ? <Recommendations query={filters.toString()} /> : <ModuleView key={view} query={new URLSearchParams({ ...values, view }).toString()} />}
    </>
  );
}
