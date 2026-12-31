import type { Metadata } from "next";
import { Suspense } from "react";
import { AnnouncementNotices } from "@/components/AnnouncementNotices";
import { Loading, PageHeading } from "@/components/ui";
import { T } from "@/i18n/LocaleContext";

export const metadata: Metadata = { title: "Announcements" };

export default function AnnouncementsPage() {
  return (
    <>
      <PageHeading title={<T k="ann.title" />}><T k="ann.lead" /></PageHeading>
      <Suspense fallback={<Loading label={<T k="ann.loading" />} />}>
        <AnnouncementNotices />
      </Suspense>
    </>
  );
}
