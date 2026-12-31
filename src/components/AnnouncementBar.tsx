import { Suspense } from "react";
import { T } from "@/i18n/LocaleContext";
import { currentAnnouncements } from "@/lib/announcements";
import { formatDate } from "@/lib/format";
import styles from "./AnnouncementBar.module.css";
import { AnnouncementTicker } from "./AnnouncementTicker";
import { LocalLandmark } from "./LocalLandmark";

/** The scrolling bar under the navigation of every page. It keeps its height while loading, so the page below does not jump. */
export function AnnouncementBar() {
  return (
    <LocalLandmark as="section" labelKey="ann.title" className={`${styles.bar} mt-2 border-y border-hairline bg-ticker text-sm text-notice-edge`}>
      <div className="mx-auto flex min-h-12 max-w-7xl items-center gap-3 px-safe">
        <Suspense fallback={null}>
          <BarContent />
        </Suspense>
      </div>
    </LocalLandmark>
  );
}

async function BarContent() {
  const announcements = await currentAnnouncements();
  if (!announcements?.length) return <p><T k={announcements ? "ann.none" : "ann.unavailable"} /></p>;
  return <AnnouncementTicker items={announcements.map((item) => ({ ...item, date: formatDate(item.created_at) }))} />;
}
