import type { ReactNode } from "react";
import { T } from "@/i18n/LocaleContext";
import { currentAnnouncements } from "@/lib/announcements";
import { formatDate } from "@/lib/format";

/** The current announcements as still, readable notices. Render inside <Suspense>. */
export async function AnnouncementNotices() {
  const announcements = await currentAnnouncements();
  if (!announcements?.length) {
    return <Frame><p className="py-3.5 text-sm"><T k={announcements ? "ann.none" : "ann.unavailable"} /></p></Frame>;
  }

  return (
    <Frame>
      <ul className="divide-y divide-hairline">
        {announcements.map(({ id, message, created_at }) => (
          <li key={id} className="py-3.5 sm:py-4">
            {/* 0.6875rem is 11px, and still follows the text size buttons. */}
            <p className="flex flex-wrap items-baseline gap-x-3 font-mono text-[0.6875rem] text-muted tabular-nums">
              <span className="font-semibold tracking-wider text-ink uppercase [&:lang(hi)]:tracking-normal [&:lang(mr)]:tracking-normal"><T k="ann.notice" /></span>
              <span><T k="ann.published" values={{ date: <time dateTime={created_at}>{formatDate(created_at)}</time> }} /></span>
            </p>
            <p className="mt-1.5 max-w-4xl leading-snug font-semibold break-words">{message}</p>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return <div className="border border-l-[3px] border-hairline border-l-notice-edge bg-notice px-4 sm:px-5">{children}</div>;
}
