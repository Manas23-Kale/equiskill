import type { Metadata } from "next";
import { Suspense } from "react";
import { JobsBrowser } from "@/components/JobsBrowser";
import { Loading, PageHeading } from "@/components/ui";
import { T } from "@/i18n/LocaleContext";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Open jobs" };

export default function JobsPage() {
  return (
    <>
      <PageHeading title={<T k="jobs.title" />}><T k="jobs.lead" /></PageHeading>
      <Suspense fallback={<Loading label={<T k="jobs.loading" />} />}>
        <Browser />
      </Suspense>
    </>
  );
}

async function Browser() {
  return <JobsBrowser path="/jobs" viewer={await getViewer()} />;
}
