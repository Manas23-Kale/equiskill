"use client";

import { Pause, Play } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { Announcement } from "@/lib/announcements";
import styles from "./AnnouncementBar.module.css";

const PIXELS_PER_SECOND = 50;

export function AnnouncementTicker({ items }: { items: (Announcement & { date: string })[] }) {
  const [paused, setPaused] = useState(false);

  // Roughly how wide the items are, to repeat short ones across a wide screen and keep one reading speed for all.
  const width = items.reduce((total, { message }) => total + message.length * 8.3 + 160, 0);
  const repeats = Math.ceil(1300 / width);
  // The track holds the same half twice and moves by one half, so the loop has no visible join.
  const half = (which: number) => (
    <div className={styles.half}>
      {Array.from({ length: repeats }, (_, repeat) =>
        items.map(({ id, message, created_at, date }, index) => {
          const copy = which + repeat > 0;
          return (
            <p key={`${repeat}-${id}`} aria-hidden={copy || undefined} className={`${styles.item} ${copy ? styles.copy : ""}`}>
              <time dateTime={created_at} className="font-mono text-xs tabular-nums">{date}</time>
              <span className="font-medium">{message}</span>
              <span aria-hidden="true" className={`text-ticker-accent ${index === items.length - 1 ? styles.lastPipe : ""}`}>|</span>
            </p>
          );
        }),
      )}
    </div>
  );

  return (
    <>
      <Link href="/announcements" className="shrink-0 py-1.5 font-bold text-ticker-accent underline underline-offset-2">Announcements</Link>
      <div className={styles.window}>
        <div className={styles.track} data-paused={paused} style={{ animationDuration: `${Math.round((width * repeats) / PIXELS_PER_SECOND)}s` }}>
          {half(0)}
          {half(1)}
        </div>
      </div>
      <button
        type="button"
        className={`${styles.toggle} flex size-8 shrink-0 items-center justify-center border border-notice-edge`}
        aria-label={paused ? "Resume scrolling announcements" : "Pause scrolling announcements"}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play aria-hidden="true" className="size-4" /> : <Pause aria-hidden="true" className="size-4" />}
      </button>
    </>
  );
}
