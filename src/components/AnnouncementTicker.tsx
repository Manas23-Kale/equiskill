"use client";

import { Megaphone, Pause, Play } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useLocale } from "@/i18n/LocaleContext";
import type { Announcement } from "@/lib/announcements";
import styles from "./AnnouncementBar.module.css";

const PIXELS_PER_SECOND = 50;

export function AnnouncementTicker({ items }: { items: (Announcement & { date: string })[] }) {
  const { t } = useLocale();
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
      {/* An icon on phones, where the word would leave the message too little room. */}
      <Link
        href="/announcements"
        className="flex shrink-0 items-center py-1.5 font-bold text-ticker-accent underline underline-offset-2 max-sm:-ml-2 max-sm:size-10 max-sm:justify-center max-sm:py-0 pointer-coarse:min-h-10"
      >
        <Megaphone aria-hidden="true" className="size-5 sm:hidden" />
        <span className="max-sm:sr-only">{t("ann.title")}</span>
      </Link>
      <div className={styles.window}>
        <div className={styles.track} data-paused={paused} style={{ animationDuration: `${Math.round((width * repeats) / PIXELS_PER_SECOND)}s` }}>
          {half(0)}
          {half(1)}
        </div>
      </div>
      <button
        type="button"
        className={`${styles.toggle} flex size-8 shrink-0 pointer-coarse:size-10 items-center justify-center rounded-full border border-notice-edge hover:bg-notice-edge hover:text-page motion-safe:transition-colors motion-safe:duration-200`}
        aria-label={t(paused ? "ann.resume" : "ann.pause")}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play aria-hidden="true" className="size-4" /> : <Pause aria-hidden="true" className="size-4" />}
      </button>
    </>
  );
}
