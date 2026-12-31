import { Suspense } from "react";
import { ANNOUNCEMENTS_UNAVAILABLE, currentAnnouncements, NO_ANNOUNCEMENTS } from "@/lib/announcements";
import { formatDate } from "@/lib/format";
import styles from "./AnnouncementBar.module.css";
import { AnnouncementTicker } from "./AnnouncementTicker";

/** The scrolling bar under the navigation of every page. It keeps its height while loading, so the page below does not jump. */
export function AnnouncementBar() {
  return (
    <section aria-label="Announcements" className={`${styles.bar} border-y border-hairline bg-ticker text-sm text-notice-edge`}>
      <div className="mx-auto flex min-h-12 max-w-7xl items-center gap-3 px-4">
        <Suspense fallback={null}>
          <BarContent />
        </Suspense>
      </div>
    </section>
  );
}

async function BarContent() {
  const announcements = await currentAnnouncements();
  if (!announcements?.length) return <p>{announcements ? NO_ANNOUNCEMENTS : ANNOUNCEMENTS_UNAVAILABLE}</p>;
  return <AnnouncementTicker items={announcements.map((item) => ({ ...item, date: formatDate(item.created_at) }))} />;
}
