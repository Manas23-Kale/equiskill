import "server-only";
import { isMissingSchema } from "@/lib/database";
import { verificationStage, type VerificationStage } from "@/lib/outcomes";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Stage for each outcome ID. Before the Phase 5 migration is run, every stage is Self-Reported. */
export async function getStages(outcomeIds: string[]): Promise<Map<string, VerificationStage>> {
  if (outcomeIds.length === 0) return new Map();
  const [proofs, checks] = await Promise.all([
    supabaseAdmin.from("proof_documents").select("candidate_outcome_id").in("candidate_outcome_id", outcomeIds),
    supabaseAdmin
      .from("outcome_verifications")
      .select("candidate_outcome_id, employer_confirmed_at, verified_at")
      .in("candidate_outcome_id", outcomeIds),
  ]);
  for (const { error } of [proofs, checks]) {
    if (error && !isMissingSchema(error)) throw new Error(`verification: ${error.message}`);
  }
  const withProof = new Set(proofs.data?.map((row) => row.candidate_outcome_id));
  const checked = new Map(checks.data?.map((row) => [row.candidate_outcome_id, row]));
  return new Map(
    outcomeIds.map((id) => [
      id,
      verificationStage({
        has_proof: withProof.has(id),
        employer_confirmed: !!checked.get(id)?.employer_confirmed_at,
        verified: !!checked.get(id)?.verified_at,
      }),
    ]),
  );
}
