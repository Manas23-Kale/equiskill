import "server-only";
import { assertOk } from "@/lib/database";
import { findJobs, type Job } from "@/lib/jobs";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Scores are worked out in supabase/phase8_employer.sql only. Pass IDs from the signed session.

export interface Match {
  /** Null when the job lists no skills. */
  score: number | null;
  matched: string[];
  missing: string[];
}

export interface Readiness {
  training_points: number;
  skill_points: number;
  qualification_points: number;
  experience_points: number;
  certificate_points: number;
  proof_points: number;
  readiness: number;
}

export async function getReadiness(profileId: string): Promise<Readiness | null> {
  const { data, error } = await supabaseAdmin.rpc("candidate_facts", { p_ids: [profileId] }).maybeSingle();
  assertOk(error, "readiness");
  return data as Readiness | null;
}

const MAX_MATCHES = 10;

/** The open jobs that suit this candidate best, leaving out those already applied for. */
export async function getJobMatches(profileId: string): Promise<{ job: Job; match: Match }[]> {
  const { data, error } = await supabaseAdmin.rpc("candidate_job_matches", { p_profile_id: profileId, p_limit: MAX_MATCHES });
  assertOk(error, "job matches");
  const matches = (data ?? []) as (Match & { job_id: string })[];
  if (matches.length === 0) return [];
  const jobs = new Map((await findJobs({ ids: matches.map(({ job_id: id }) => id) }, 0, MAX_MATCHES)).map((job) => [job.id, job]));
  return matches.flatMap(({ job_id: id, ...match }) => {
    const job = jobs.get(id);
    return job ? [{ job, match }] : [];
  });
}

export interface JobAlert {
  id: string;
  match_score: number | null;
  read_at: string | null;
  created_at: string;
  job: { id: string; title: string; state: string; district: string; company: { name: string } };
}

const MAX_ALERTS = 50;

/** Newest first. Alerts for jobs that have closed since are left out. */
export async function getJobAlerts(profileId: string): Promise<JobAlert[]> {
  const { data, error } = await supabaseAdmin
    .from("job_alerts")
    .select("id, match_score, read_at, created_at, job:jobs!inner(id, title, state, district, company:companies!inner(name))")
    .eq("profile_id", profileId)
    .eq("job.status", "open")
    .eq("job.company.verified", true)
    .order("created_at", { ascending: false })
    .limit(MAX_ALERTS)
    .overrideTypes<JobAlert[], { merge: false }>();
  assertOk(error, "job alerts");
  return data ?? [];
}

export async function getApplicantMatches(companyId: string) {
  const { data, error } = await supabaseAdmin.rpc("applicant_matches", { p_company_id: companyId });
  assertOk(error, "applicant matches");
  const rows = (data ?? []) as (Match & { application_id: string; readiness: number })[];
  return new Map(rows.map((row) => [row.application_id, row]));
}

export const SEARCH_PAGE_SIZE = 20;

export interface CandidateMatch extends Match {
  profile_id: string;
  full_name: string;
  state: string;
  district: string;
  sector: string;
  employment_status: string;
  qualification: string | null;
  experience_years: number | null;
  summary: string | null;
  skills: string[];
  unverified: boolean;
  email: string | null;
  primary_phone: string | null;
  readiness: number;
  job_title: string | null;
  total: number;
}

interface SearchFilters {
  companyId: string;
  jobId: string | null;
  skill: string | null;
  state: string | null;
  sector: string | null;
  page: number;
}

/** The database returns only candidates who agreed to be visible, and hides contacts that are not shared. */
export async function searchCandidates(filters: SearchFilters): Promise<CandidateMatch[]> {
  const { data, error } = await supabaseAdmin.rpc("search_matches", {
    p_company_id: filters.companyId,
    p_job_id: filters.jobId,
    p_skill: filters.skill,
    p_state: filters.state,
    p_sector: filters.sector,
    p_limit: SEARCH_PAGE_SIZE,
    p_offset: (filters.page - 1) * SEARCH_PAGE_SIZE,
  });
  assertOk(error, "candidate search");
  return (data ?? []) as CandidateMatch[];
}
