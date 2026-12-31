import type { Metadata } from "next";
import { Suspense } from "react";
import { JobsBrowser } from "@/components/JobsBrowser";
import { PortalHeader } from "@/components/PortalHeader";
import { Loading } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Find jobs" };

export default function CandidateJobsPage() {
  return (
    <>
      <PortalHeader portal="candidate" current="/candidate/jobs" />
      <Suspense fallback={<Loading label="Loading open jobs" />}>
        <Browser />
      </Suspense>
    </>
  );
}

async function Browser() {
  await requirePortalSession("candidate");
  return <JobsBrowser path="/candidate/jobs" viewer={await getViewer()} />;
}
