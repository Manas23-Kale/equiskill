import { readinessLevel } from "@/lib/readiness";

interface Props {
  match: { score: number | null; matched: string[]; missing: string[] };
  /** Set when each row may be compared with a different job. */
  jobTitle?: string | null;
}

/** The percentage with the skills behind it, so it can be checked by eye. */
export function MatchScore({ match, jobTitle }: Props) {
  if (match.score === null) return <span className="text-xs">No score: there is no job with skills to compare.</span>;
  return (
    <div className="min-w-44">
      <span className="font-mono text-base font-bold">{match.score}%</span>
      {jobTitle && <span className="block text-xs">for {jobTitle}</span>}
      <span aria-hidden="true" className="mt-1 mb-1.5 block h-2 border border-line bg-page">
        <span className="block h-full bg-link" style={{ width: `${match.score}%` }} />
      </span>
      <span className="block text-xs"><strong>Has:</strong> {match.matched.join(", ") || "none"}</span>
      <span className="block text-xs"><strong>Missing:</strong> {match.missing.join(", ") || "none"}</span>
    </div>
  );
}

export function ReadinessTag({ score }: { score: number }) {
  const { code, label } = readinessLevel(score);
  return (
    <span className="mt-1 block text-xs font-normal">
      Readiness {code}: {label} ({score}/100)
    </span>
  );
}

export function MatchNote() {
  return (
    <details className="mb-3 text-sm">
      <summary className="link w-fit cursor-pointer">How the match and readiness scores work</summary>
      <div className="mt-2 max-w-3xl space-y-1 border border-line bg-panel p-3">
        <p>
          <strong>Match (100):</strong> share of the job&apos;s skills listed in the profile 70, same sector 10, same state 5, same district 5,
          readiness 10.
        </p>
        <p>
          <strong>Readiness (100):</strong> training completed 25, skills 30, qualification 10, experience 15, certificates 10, proof of
          employment 10. R1 is below 40, R2 is 40 to 69 and R3 is 70 or more.
        </p>
        <p>Both use what candidates entered themselves. They help to sort a list and should not decide who gets a job.</p>
      </div>
    </details>
  );
}
