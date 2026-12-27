import "server-only";
import { maskEmail, maskPhone } from "@/lib/format";
import type { OutcomeFacts } from "@/lib/outcomes";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Shared by the portal pages and their API routes. Pass IDs from the signed session only.

export interface CandidateOutcome extends OutcomeFacts {
  id: string;
  state: string;
  district: string;
  sector: string;
  training_provider: string;
  graduate_status: string;
  monthly_salary: number | null;
  last_feedback_date: string | null;
  company: { name: string; verified: boolean } | null;
}

/** Returns null if the profile no longer exists. Contact details are masked. */
export async function getCandidateRecord(profileId: string) {
  const [profile, outcome] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("sidh_id, full_name, email, primary_phone, secondary_phone, state, district, created_at")
      .eq("id", profileId)
      .maybeSingle(),
    supabaseAdmin
      .from("candidate_outcomes")
      .select(
        `id, state, district, sector, training_provider, employment_status, graduate_status, monthly_salary,
         retention_months, last_feedback_date, feedback_status,
         company:companies!candidate_outcomes_company_id_fkey(name, verified)`,
      )
      .eq("profile_id", profileId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .overrideTypes<CandidateOutcome, { merge: false }>(),
  ]);
  if (profile.error) throw new Error(`profile: ${profile.error.message}`);
  if (outcome.error) throw new Error(`outcome: ${outcome.error.message}`);
  if (!profile.data) return null;

  return {
    profile: {
      ...profile.data,
      email: maskEmail(profile.data.email),
      primary_phone: maskPhone(profile.data.primary_phone),
      secondary_phone: maskPhone(profile.data.secondary_phone),
    },
    outcome: outcome.data,
  };
}

/** Hires are totals only: no candidate details leave this function. */
export async function getEmployerOverview(companyId: string | null) {
  const empty = { company: null, jobs: [], hires: null };
  if (!companyId) return empty;

  async function countHires(filter?: { status: string } | { minMonths: number }) {
    let query = supabaseAdmin
      .from("candidate_outcomes")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId);
    if (filter && "status" in filter) query = query.eq("employment_status", filter.status);
    if (filter && "minMonths" in filter) query = query.gte("retention_months", filter.minMonths);
    const { count, error } = await query;
    if (error || count === null) throw new Error(`hires: ${error?.message ?? "no count returned"}`);
    return count;
  }

  const [company, jobs, total, employed, apprentice, months3, months6, months12] = await Promise.all([
    supabaseAdmin.from("companies").select("name, sector, state, district, verified").eq("id", companyId).maybeSingle(),
    supabaseAdmin
      .from("jobs")
      .select("id, title, sector, state, district, min_salary, max_salary, status")
      .eq("company_id", companyId)
      .order("title")
      .order("id"),
    countHires(),
    countHires({ status: "employed" }),
    countHires({ status: "apprentice" }),
    countHires({ minMonths: 3 }),
    countHires({ minMonths: 6 }),
    countHires({ minMonths: 12 }),
  ]);
  if (company.error) throw new Error(`company: ${company.error.message}`);
  if (jobs.error) throw new Error(`jobs: ${jobs.error.message}`);
  if (!company.data) return empty;

  return {
    company: company.data,
    jobs: jobs.data,
    hires: { total, employed, apprentice, retained: { months_3: months3, months_6: months6, months_12: months12 } },
  };
}
