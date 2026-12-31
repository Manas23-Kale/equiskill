import type { Metadata } from "next";
import { Suspense } from "react";
import { AnnouncementNotices } from "@/components/AnnouncementNotices";
import { Loading, PageHeading } from "@/components/ui";

export const metadata: Metadata = { title: "Announcements" };

export default function AnnouncementsPage() {
  return (
    <>
      <PageHeading title="Announcements">Current notices from the EquiSkill team.</PageHeading>
      <Suspense fallback={<Loading label="Loading announcements" />}>
        <AnnouncementNotices />
      </Suspense>
    </>
  );
}
