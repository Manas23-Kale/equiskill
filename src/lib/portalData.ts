import "server-only";
import { assertOk, isMissingSchema } from "@/lib/database";
import { demoIsOn } from "@/lib/demo";
import { maskEmail, maskPhone } from "@/lib/format";
import type { OutcomeFacts } from "@/lib/outcomes";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStages } from "@/lib/verification";

// Shared by the portal pages and their API routes. Pass IDs from the signed session only.

export interface CandidateOutcome extends OutcomeFacts {
  id: string;
  state: string;
  district: string;
  sector: string;
  training_provider: string;
  graduate_status: string;
  feedback_status: string;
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

export interface CandidateProfile {
  qualification: string | null;
  experience_years: number | null;
  summary: string | null;
  skills: string[];
  visible_to_employers: boolean;
  share_contact: boolean;
  consent_followup: boolean;
  share_certificates: boolean;
  /** Read from a resume and not confirmed yet. */
  resume_draft: Pick<CandidateProfile, "qualification" | "experience_years" | "summary" | "skills"> | null;
}

/** Null when nothing has been saved yet. Throws SetupError before the Phase 5 migration is run. */
export async function getCandidateProfile(profileId: string): Promise<CandidateProfile | null> {
  const { data, error } = await supabaseAdmin
    .from("candidate_profiles")
    // All columns, because the two newest are missing until the Phase 7 migration is run.
    .select("*")
    .eq("profile_id", profileId)
    .maybeSingle();
  assertOk(error, "candidate profile");
  return data;
}

export const PROVE_PHONE_FIRST =
  "Log in once with an OTP sent to your mobile number before you share it or agree to calls. This shows the number is yours.";

/** Someone who registered here must log in by SMS once before their number can be shared or called. */
export async function phoneIsProven(profileId: string): Promise<boolean> {
  if (demoIsOn()) return true;
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("registration_source, phone_verified_at")
    .eq("id", profileId)
    .maybeSingle();
  assertOk(error, "phone check");
  return data !== null && (data.registration_source !== "self_registered" || data.phone_verified_at !== null);
}

export interface Certificate {
  id: string;
  title: string;
  issuer: string;
  issued_on: string | null;
  file_name: string | null;
  storage_path: string | null;
}

export async function getCertificates(profileId: string): Promise<Certificate[]> {
  const { data, error } = await supabaseAdmin
    .from("candidate_certificates")
    .select("id, title, issuer, issued_on, file_name, storage_path")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false });
  assertOk(error, "certificates");
  return data ?? [];
}

/** Self-registered accounts stay flagged until a reviewer verifies them. */
export async function isUnverifiedAccount(profileId: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("registration_source, verification_status")
    .eq("id", profileId)
    .maybeSingle();
  if (error && !isMissingSchema(error)) throw new Error(`account: ${error.message}`);
  return data?.registration_source === "self_registered" && data.verification_status !== "verified";
}

export async function getProofs(outcomeId: string) {
  const [proofs, stages] = await Promise.all([
    supabaseAdmin
      .from("proof_documents")
      .select("id, document_type, file_name, storage_path, created_at")
      .eq("candidate_outcome_id", outcomeId)
      .order("created_at", { ascending: false }),
    getStages([outcomeId]),
  ]);
  assertOk(proofs.error, "proofs");
  return { proofs: proofs.data ?? [], stage: stages.get(outcomeId) ?? "Self-Reported" };
}

const LISTING_COLUMNS = "id, title, sector, state, district, min_salary, max_salary, status";

export interface Listing {
  id: string;
  title: string;
  sector: string;
  state: string;
  district: string;
  min_salary: number | null;
  max_salary: number | null;
  status: string;
  listing_type: string;
  required_skills: string[];
}

async function getListings(companyId: string): Promise<Listing[]> {
  const load = (columns: string) =>
    supabaseAdmin.from("jobs").select(columns).eq("company_id", companyId).order("title").order("id")
      .overrideTypes<Listing[], { merge: false }>();
  let result = await load(`${LISTING_COLUMNS}, listing_type, required_skills`);
  // The two newest columns are missing until the Phase 5 migration is run.
  if (isMissingSchema(result.error)) result = await load(LISTING_COLUMNS);
  if (result.error) throw new Error(`jobs: ${result.error.message}`);
  return result.data.map((job) => ({ ...job, listing_type: job.listing_type ?? "job", required_skills: job.required_skills ?? [] }));
}

/** Hires are totals only: no candidate details leave this function. */
export async function getEmployerOverview(companyId: string | null) {
  const empty = { company: null, jobs: [] as Listing[], hires: null };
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
    getListings(companyId),
    countHires(),
    countHires({ status: "employed" }),
    countHires({ status: "apprentice" }),
    countHires({ minMonths: 3 }),
    countHires({ minMonths: 6 }),
    countHires({ minMonths: 12 }),
  ]);
  if (company.error) throw new Error(`company: ${company.error.message}`);
  if (!company.data) return empty;

  return {
    company: company.data,
    jobs,
    hires: { total, employed, apprentice, retained: { months_3: months3, months_6: months6, months_12: months12 } },
  };
}

const MAX_HIRES_SHOWN = 100;

interface HireRow {
  id: string;
  sector: string;
  employment_status: string;
  retention_months: number;
  profile: { full_name: string };
}

/** People recorded as hired by this company. Contact details and pay are left out. */
export async function getHires(companyId: string) {
  const { data, error } = await supabaseAdmin
    .from("candidate_outcomes")
    .select("id, sector, employment_status, retention_months, profile:profiles!candidate_outcomes_profile_id_fkey!inner(full_name)")
    .eq("company_id", companyId)
    .order("retention_months", { ascending: false })
    .order("id")
    .limit(MAX_HIRES_SHOWN)
    .overrideTypes<HireRow[], { merge: false }>();
  if (error) throw new Error(`hires: ${error.message}`);
  const stages = await getStages(data.map((row) => row.id));
  return data.map((row) => ({ ...row, stage: stages.get(row.id) ?? ("Self-Reported" as const) }));
}

export const SEARCH_PAGE_SIZE = 20;

export interface CandidateMatch {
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
  matched_skills: number;
  required_skills: number;
  unverified: boolean;
  email: string | null;
  primary_phone: string | null;
  total: number;
}

/** The database returns only candidates who agreed to be visible, and hides contacts that are not shared. */
export async function searchCandidates(filters: { skills: string[]; state: string | null; sector: string | null; page: number }) {
  const { data, error } = await supabaseAdmin.rpc("search_candidates", {
    p_skills: filters.skills,
    p_state: filters.state,
    p_sector: filters.sector,
    p_limit: SEARCH_PAGE_SIZE,
    p_offset: (filters.page - 1) * SEARCH_PAGE_SIZE,
  });
  assertOk(error, "candidate search");
  return data as CandidateMatch[];
}
