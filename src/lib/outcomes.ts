export interface OutcomeFacts {
  employment_status: string;
  retention_months: number;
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

export interface VerificationFacts {
  has_proof: boolean;
  employer_confirmed: boolean;
  verified: boolean;
}

/** The highest step recorded for an outcome. */
export function verificationStage({ has_proof, employer_confirmed, verified }: VerificationFacts): VerificationStage {
  if (verified) return "Verified";
  if (employer_confirmed) return "Employer Confirmed";
  return has_proof ? "Proof Attached" : "Self-Reported";
}

export const STAGE_NOTE =
  "Proof Attached means a document was recorded, not that it was checked. Stages on DEMO- records are sample data.";
