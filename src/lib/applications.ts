import "server-only";
import { assertOk, loadOrSetup } from "@/lib/database";
import { getApplicantMatches, type Match } from "@/lib/matching";
import type { ApplicationStatus } from "@/lib/reference";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Pass IDs from the signed session only.

export interface CandidateApplication {
  id: string;
  status: ApplicationStatus;
  share_contact: boolean;
  created_at: string;
  job: { id: string; title: string; listing_type: string; status: string; state: string; district: string; company: { name: string } };
  events: { status: ApplicationStatus; created_at: string }[];
}

export async function getMyApplications(profileId: string): Promise<CandidateApplication[]> {
  const { data, error } = await supabaseAdmin
    .from("job_applications")
    .select(
      `id, status, share_contact, created_at,
       job:jobs!inner(id, title, listing_type, status, state, district, company:companies!inner(name)),
       events:application_events(status, created_at)`,
    )
    .eq("profile_id", profileId)
    .order("updated_at", { ascending: false })
    .order("created_at", { referencedTable: "application_events" })
    .overrideTypes<CandidateApplication[], { merge: false }>();
  assertOk(error, "applications");
  return data ?? [];
}

const MAX_APPLICANTS_SHOWN = 100;

export interface Applicant {
  id: string;
  status: ApplicationStatus;
  message: string | null;
  created_at: string;
  job: { id: string; title: string; status: string };
  /** Null until the Phase 8 migration is run. */
  match: (Match & { readiness: number }) | null;
  full_name: string;
  location: { state: string | null; district: string | null };
  unverified: boolean;
  contact: { email: string; phone: string | null } | null;
  details: { qualification: string | null; experience_years: number | null; skills: string[]; summary: string | null } | null;
  /** Null unless the candidate chose to share them. */
  certificates: { title: string; issuer: string }[] | null;
}

interface ApplicantRow extends Omit<Applicant, "full_name" | "match" | "location" | "unverified" | "contact" | "details" | "certificates"> {
  share_contact: boolean;
  profile: {
    full_name: string;
    email: string;
    primary_phone: string | null;
    state: string | null;
    district: string | null;
    registration_source: string;
    verification_status: string;
    details: (NonNullable<Applicant["details"]> & { share_certificates: boolean }) | null;
    certificates: { title: string; issuer: string }[];
  };
}

/** Applications to this company's listings. Withdrawn ones are left out, and so is anything not shared. */
export async function getApplicants(companyId: string, status: string | null): Promise<Applicant[]> {
  let query = supabaseAdmin
    .from("job_applications")
    .select(
      `id, status, message, share_contact, created_at,
       job:jobs!inner(id, title, status),
       profile:profiles!inner(full_name, email, primary_phone, state, district, registration_source, verification_status,
         details:candidate_profiles(qualification, experience_years, skills, summary, share_certificates),
         certificates:candidate_certificates(title, issuer))`,
    )
    .eq("job.company_id", companyId)
    .neq("status", "withdrawn");
  if (status) query = query.eq("status", status);
  const [{ data, error }, matches] = await Promise.all([
    query
      .order("created_at", { ascending: false })
      .limit(MAX_APPLICANTS_SHOWN)
      .overrideTypes<ApplicantRow[], { merge: false }>(),
    loadOrSetup(() => getApplicantMatches(companyId)),
  ]);
  assertOk(error, "applicants");
  return (data ?? []).map(({ share_contact, profile, ...row }) => ({
    ...row,
    match: matches.data?.get(row.id) ?? null,
    full_name: profile.full_name,
    location: { state: profile.state, district: profile.district },
    unverified: profile.registration_source === "self_registered" && profile.verification_status !== "verified",
    contact: share_contact ? { email: profile.email, phone: profile.primary_phone } : null,
    details: profile.details,
    certificates: profile.details?.share_certificates ? profile.certificates : null,
  }));
}

/** Applications nobody at the company has acted on yet. */
export async function countNewApplicants(companyId: string): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from("job_applications")
    .select("id, job:jobs!inner(company_id)")
    .eq("job.company_id", companyId)
    .eq("status", "applied");
  assertOk(error, "new applicants");
  return data?.length ?? 0;
}
