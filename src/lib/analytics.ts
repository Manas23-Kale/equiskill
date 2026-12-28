import "server-only";
import { getOpenCourses, type PublicCourse } from "@/lib/courses";
import { assertOk, loadOrSetup } from "@/lib/database";
import type { VerificationStage } from "@/lib/outcomes";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Totals are counted inside the database, so no personal data is loaded to work them out.

export interface Analytics {
  total: number;
  working: number;
  funnel: Record<"enrolled" | "graduated" | "placed" | "months_3" | "months_6" | "months_12", number>;
  stages: Record<VerificationStage, number>;
  regions: { state: string; graduates: number; placed: number; months_3: number; months_6: number; months_12: number }[];
}

export async function getAnalytics(state: string | null, sector: string | null): Promise<Analytics> {
  const { data, error } = await supabaseAdmin.rpc("admin_analytics", { p_state: state, p_sector: sector });
  assertOk(error, "analytics");
  return data as Analytics;
}

export interface SectorDemand {
  sector: string;
  open_jobs: number;
  open_programs: number;
  job_seekers: number;
}

export interface SkillGap {
  sector: string;
  skill: string;
  demand_pct: number;
  supply_pct: number;
  gap: number;
  open_programs: number;
  courses: PublicCourse[];
}

export async function getSkillInsights(sector: string | null) {
  const [demand, gaps, teaching] = await Promise.all([
    supabaseAdmin.rpc("sector_demand"),
    supabaseAdmin.rpc("skill_gaps", { p_sector: sector }),
    coursesBySkill(),
  ]);
  assertOk(demand.error, "sector demand");
  assertOk(gaps.error, "skill gaps");
  return { demand: demand.data as SectorDemand[], gaps: (gaps.data as SkillGap[]).map((row) => ({ ...row, courses: teaching(row.skill) })) };
}

/** Finds the published courses that teach a skill. Finds none until the Phase 8 migration is run. */
async function coursesBySkill(): Promise<(skill: string) => PublicCourse[]> {
  const { data } = await loadOrSetup(getOpenCourses);
  return (skill) => (data ?? []).filter((course) => course.skills.some((taught) => taught.toLowerCase() === skill.toLowerCase()));
}

interface InsightTotals {
  staff: number;
  staff_with_skills: number;
  /** Null when fewer than 5 people have saved skills. */
  workforce: { skill: string; people: number }[] | null;
  open_jobs: number;
  /** "having" is null when fewer than 5 candidates in the sector have saved skills. */
  needs: { skill: string; jobs: number; people: number; having: number | null }[];
  applications: Record<string, number>;
}

/** Totals for one company, with how far its open jobs ask for skills that candidates lack. */
export async function getEmployerInsights(companyId: string) {
  const [{ data, error }, teaching] = await Promise.all([
    supabaseAdmin.rpc("employer_insights", { p_company_id: companyId }),
    coursesBySkill(),
  ]);
  assertOk(error, "employer insights");
  const totals = data as InsightTotals;
  const needs = totals.needs.map((need) => {
    const demand = Math.round((need.jobs / totals.open_jobs) * 100);
    const supply = need.having === null ? null : Math.round((need.having / need.people) * 100);
    return { skill: need.skill, jobs: need.jobs, demand, supply, gap: supply === null ? null : demand - supply, courses: teaching(need.skill) };
  });
  return { ...totals, needs: needs.sort((a, b) => (b.gap ?? -101) - (a.gap ?? -101)) };
}
