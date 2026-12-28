import "server-only";
import { assertOk } from "@/lib/database";
import type { DatabaseFilters } from "@/lib/reports/filters";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Raw counts from supabase/phase9_analytics.sql. Never send these to a browser as they are:
// views.ts and recommendations.ts hide small groups first.

type Milestone = 3 | 6 | 12;

/** One group of people. See the comment on report_groups for what kept and left mean. */
export type Group = {
  key: string;
  label: string;
  /** Set only when everyone in the group shares it. */
  state: string | null;
  sector: string | null;
  learners: number;
  completed: number;
  dropped: number;
  placed: number;
  working: number;
  verified: number;
  confirmed: number;
  proof: number;
} & Record<`${"reached" | "kept" | "left"}_${Milestone}`, number>;

export type GroupBy = "all" | "cohort" | "provider" | "company" | "sector" | "state";

export interface ReadinessRow {
  /** Null for the total. */
  sector: string | null;
  people: number;
  before: number;
  after: number;
  finished: number;
  finished_before: number | null;
  finished_after: number | null;
}

export interface Offer {
  kind: "course" | "program";
  id: string;
  title: string;
  company: string;
  sector: string;
  status: "open" | "closed";
  skills: string[];
  interested: number;
  learners: number;
  certificates: number;
  working: number;
  jobs_total: number;
  jobs_matching: number;
}

export interface CourseData {
  interested: number;
  learners: number;
  working: number;
  certificates: number;
  offers: Offer[];
  providers: { company_id: string; company: string; offers: number; interested: number; learners: number; certificates: number; working: number }[];
}

export interface SkillRow {
  /** Null for the whole filtered area. */
  state: string | null;
  sector: string;
  skill: string;
  jobs_asking: number;
  jobs_total: number;
  people_with: number;
  certified: number;
  people_total: number;
}

interface HiringTotals {
  applied: number;
  hired: number;
  timed: number;
  median_days: number | null;
}

export interface EmploymentData extends HiringTotals {
  open: number;
  closed: number;
  undated: number;
  reviewed: number;
  shortlisted: number;
  withdrawn: number;
  average_days: number | null;
  months: { month: string; posted: number; applied: number; hired: number }[];
  cells: { state: string; sector: string; open_jobs: number; seekers: number }[];
  sectors: (HiringTotals & { sector: string; reviewed: number; shortlisted: number })[];
  companies: (HiringTotals & { company_id: string; name: string; state: string; sector: string; waiting: number })[];
}

export interface OutcomeData {
  reasons: Record<string, number>;
  /** Keys 1 to 6, from the lowest pay to the highest. */
  bands: Record<string, number>;
  pay: { sector: string | null; people: number; low: number; middle: number; high: number }[];
}

/** Reads each set of figures at most once, however many parts of a report use it. */
export function createReportData(filters: DatabaseFilters) {
  const loaded = new Map<string, Promise<unknown>>();
  function load<T>(name: string, by?: GroupBy): Promise<T> {
    const key = `${name}:${by}`;
    let result = loaded.get(key);
    if (!result) {
      result = (async () => {
        const { data, error } = await supabaseAdmin.rpc(name, { f: filters, ...(by && { p_by: by }) });
        assertOk(error, name);
        return data;
      })();
      loaded.set(key, result);
    }
    return result as Promise<T>;
  }

  return {
    filters,
    groups: (by: GroupBy) => load<Group[]>("report_groups", by),
    readiness: () => load<ReadinessRow[]>("report_readiness"),
    courses: () => load<CourseData>("report_courses"),
    skills: () => load<SkillRow[]>("report_skills"),
    employment: () => load<EmploymentData>("report_employment"),
    outcomes: () => load<OutcomeData>("report_outcomes"),
  };
}

/** True when jobs are narrowed but job seekers are not, so comparing the two would mislead. */
export const jobsAreNarrowed = ({ filters }: ReportData) => "company" in filters || "program" in filters || "course" in filters;

export type ReportData = ReturnType<typeof createReportData>;
