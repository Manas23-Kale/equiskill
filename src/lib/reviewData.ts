import "server-only";
import { assertOk } from "@/lib/database";
import { maskEmail, maskPhone } from "@/lib/format";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// For the reviewer portal only: check for an admin session first.

const LIMIT = 50;

interface CallRow {
  id: string;
  target_phone: string;
  contact_type: string;
  status: string;
  notes: string | null;
  created_at: string;
  outcome: { profile: { full_name: string; sidh_id: string } };
}

export async function getRecentCalls() {
  const { data, error } = await supabaseAdmin
    .from("call_logs")
    .select(
      `id, target_phone, contact_type, status, notes, created_at,
       outcome:candidate_outcomes!inner(profile:profiles!candidate_outcomes_profile_id_fkey!inner(full_name, sidh_id))`,
    )
    .order("created_at", { ascending: false })
    .limit(LIMIT)
    .overrideTypes<CallRow[], { merge: false }>();
  if (error) throw new Error(`call logs: ${error.message}`);
  return data.map((row) => ({ ...row, target_phone: maskPhone(row.target_phone) }));
}

interface AccountRow {
  id: string;
  sidh_id: string;
  full_name: string;
  email: string;
  primary_phone: string | null;
  phone_verified_at: string | null;
  created_at: string;
}

/** Candidates only. Employers are reviewed with their documents: see getCompanyQueue. */
export async function getUnverifiedAccounts() {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("id, sidh_id, full_name, email, primary_phone, phone_verified_at, created_at")
    .eq("role", "candidate")
    .eq("registration_source", "self_registered")
    .eq("verification_status", "unverified")
    .order("created_at")
    .limit(LIMIT)
    .overrideTypes<AccountRow[], { merge: false }>();
  assertOk(error, "registrations");
  return (data ?? []).map((row) => ({ ...row, email: maskEmail(row.email), primary_phone: maskPhone(row.primary_phone) }));
}

interface ProofRow {
  id: string;
  document_type: string;
  file_name: string;
  storage_path: string | null;
  created_at: string;
  outcome: {
    id: string;
    company: { name: string } | null;
    profile: { full_name: string; sidh_id: string };
    check: { employer_confirmed_at: string | null } | null;
  };
}

/** Newest documents whose outcome a reviewer has not verified yet. */
export async function getProofQueue() {
  const { data, error } = await supabaseAdmin
    .rpc("pending_proofs", { p_limit: LIMIT })
    .select(
      `id, document_type, file_name, storage_path, created_at,
       outcome:candidate_outcomes!inner(id,
         company:companies!candidate_outcomes_company_id_fkey(name),
         profile:profiles!candidate_outcomes_profile_id_fkey!inner(full_name, sidh_id),
         check:outcome_verifications(employer_confirmed_at))`,
    );
  assertOk(error, "proof queue");
  return (data ?? []) as unknown as ProofRow[];
}
