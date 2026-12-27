import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, PageHeading, PortalTag } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { AdminDashboard } from "./AdminDashboard";
import { AdminTabs } from "./AdminTabs";

export const metadata: Metadata = { title: "Reviewer portal" };

export default function AdminPage() {
  return (
    <>
      <PageHeading title="Reviewer portal" tag={<PortalTag number="03" />}>Candidate outcomes and follow-up calls. Filters apply to the figures, charts and table together.</PageHeading>
      <AdminTabs current="outcomes" />
      <Suspense fallback={<Loading label="Loading outcomes" />}>
        <AdminGate />
      </Suspense>
    </>
  );
}

async function AdminGate() {
  await requirePortalSession("admin");
  return <AdminDashboard />;
}
