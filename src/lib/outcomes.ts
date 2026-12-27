export interface OutcomeFacts {
  employment_status: string;
  retention_months: number;
  feedback_status: string;
  company: { verified: boolean } | null;
}

export const MILESTONES = [3, 6, 12] as const;
export type MilestoneState = "reached" | "upcoming" | "not_reached";

const isWorking = (outcome: OutcomeFacts) =>
  ["employed", "self_employed", "apprentice"].includes(outcome.employment_status);

/**
 * Follow-up milestones count months in work. While someone is working, a later
 * milestone is still to come; once they have stopped, it was not reached.
 */
export function milestones(outcome: OutcomeFacts): { months: number; state: MilestoneState }[] {
  const working = isWorking(outcome);
  return MILESTONES.map((months) => ({
    months,
    state: outcome.retention_months >= months ? "reached" : working ? "upcoming" : "not_reached",
  }));
}

export const VERIFICATION_STAGES = ["Self-Reported", "Proof Attached", "Employer Confirmed", "Verified"] as const;
export type VerificationStage = (typeof VERIFICATION_STAGES)[number];

/**
 * ILLUSTRATIVE ONLY. The database has no verification or proof records yet, so
 * the stage is estimated from fields that do exist. Every screen that shows it
 * must also show STAGE_NOTE. Replace this once real verification data is stored.
 */
export function illustrativeStage(outcome: OutcomeFacts): VerificationStage {
  // Someone who is not working has no employment to prove.
  if (outcome.feedback_status !== "completed" || !isWorking(outcome)) return "Self-Reported";
  if (!outcome.company?.verified) return "Proof Attached";
  return outcome.retention_months >= 6 ? "Verified" : "Employer Confirmed";
}

export const STAGE_NOTE =
  "Verification stages are illustrative. They are estimated from employment, follow-up status, employer registration and months in work. No proof has been checked.";
