import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionTabs } from "@/components/SectionTabs";
import { Loading, PageHeading, PortalTag } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { AnnouncementManager } from "./AnnouncementManager";

export const metadata: Metadata = { title: "Announcements" };

export default function AnnouncementsPage() {
  return (
    <>
      <PageHeading title="Announcements" tag={<PortalTag number="03" />}>
        Show one message on the home page and the candidate portal. No email, SMS or call is sent.
      </PageHeading>
      <SectionTabs portal="admin" current="/admin/announcements" />
      <Suspense fallback={<Loading label="Loading announcements" />}>
        <AnnouncementsGate />
      </Suspense>
    </>
  );
}

async function AnnouncementsGate() {
  await requirePortalSession("admin");
  return <AnnouncementManager />;
}
