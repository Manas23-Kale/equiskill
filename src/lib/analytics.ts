import "server-only";
import { assertOk } from "@/lib/database";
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
}

export async function getSkillInsights(sector: string | null) {
  const [demand, gaps] = await Promise.all([
    supabaseAdmin.rpc("sector_demand"),
    supabaseAdmin.rpc("skill_gaps", { p_sector: sector }),
  ]);
  assertOk(demand.error, "sector demand");
  assertOk(gaps.error, "skill gaps");
  return { demand: demand.data as SectorDemand[], gaps: gaps.data as SkillGap[] };
}
