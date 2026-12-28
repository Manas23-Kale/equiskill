import type { Metadata } from "next";
import { Suspense } from "react";
import { JobsBrowser } from "@/components/JobsBrowser";
import { SectionTabs } from "@/components/SectionTabs";
import { Loading, PageHeading, PortalTag } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Find jobs" };

export default function CandidateJobsPage() {
  return (
    <>
      <PageHeading title="Find jobs" tag={<PortalTag number="01" />}>Search open jobs and skilling programs from verified companies, and apply.</PageHeading>
      <SectionTabs portal="candidate" current="/candidate/jobs" />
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
