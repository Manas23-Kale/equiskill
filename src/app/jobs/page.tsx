import type { Metadata } from "next";
import { Suspense } from "react";
import { JobsBrowser } from "@/components/JobsBrowser";
import { Loading, PageHeading } from "@/components/ui";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Open jobs" };

export default function JobsPage() {
  return (
    <>
      <PageHeading title="Open jobs">Open jobs and skilling programs from verified companies. Pay is per month, in Indian rupees.</PageHeading>
      <Suspense fallback={<Loading label="Loading open jobs" />}>
        <Browser />
      </Suspense>
    </>
  );
}

async function Browser() {
  return <JobsBrowser path="/jobs" viewer={await getViewer()} />;
}
