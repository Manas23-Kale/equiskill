import type { Metadata } from "next";
import { Suspense } from "react";
import { PortalHeader } from "@/components/PortalHeader";
import { Loading } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { AnnouncementManager } from "./AnnouncementManager";

export const metadata: Metadata = { title: "Announcements" };

export default function AnnouncementsPage() {
  return (
    <>
      <PortalHeader portal="admin" current="/admin/announcements" />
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
