import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, PageHeading } from "@/components/ui";
import { JobsBrowser } from "./JobsBrowser";

export const metadata: Metadata = { title: "Open jobs" };

export default function JobsPage() {
  return (
    <>
      <PageHeading title="Open jobs">Open jobs and skilling programs from verified companies. Pay is per month, in Indian rupees.</PageHeading>
      <Suspense fallback={<Loading label="Loading open jobs" />}>
        <JobsBrowser />
      </Suspense>
    </>
  );
}
