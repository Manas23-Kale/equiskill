import "server-only";
import type { Viewer } from "@/components/JobDialog";
import { getMyApplications } from "@/lib/applications";
import { getSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";
import { phoneIsProven, PROVE_PHONE_FIRST } from "@/lib/portalData";

/** What the job list needs to know about whoever is looking at it. */
export async function getViewer(): Promise<Viewer> {
  const session = await getSession();
  if (session?.role !== "candidate") return { kind: session ? "other" : "guest", applied: {} };

  // Before the Phase 7 migration is run, jobs can still be browsed.
  const { data } = await loadOrSetup(() =>
    Promise.all([getMyApplications(session.profile_id), phoneIsProven(session.profile_id)]),
  );
  const [applications, proven] = data ?? [[], false];
  return {
    kind: "candidate",
    applied: Object.fromEntries(applications.filter(({ status }) => status !== "withdrawn").map(({ job, status }) => [job.id, status])),
    phoneProblem: proven ? undefined : PROVE_PHONE_FIRST,
  };
}
