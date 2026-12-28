/** The points themselves are worked out by candidate_facts in supabase/phase8_employer.sql. */
export function readinessLevel(score: number): { code: "R1" | "R2" | "R3"; label: string } {
  if (score >= 70) return { code: "R3", label: "Job ready" };
  if (score >= 40) return { code: "R2", label: "Developing" };
  return { code: "R1", label: "Getting started" };
}
