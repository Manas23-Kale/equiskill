import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, PageHeading } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { AdminDashboard } from "./AdminDashboard";

export const metadata: Metadata = { title: "Reviewer portal" };

export default function AdminPage() {
  return (
    <>
      <PageHeading title="Reviewer portal">Candidate outcomes and follow-up calls. Filters apply to the figures, charts and table together.</PageHeading>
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
