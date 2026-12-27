"use client";

import { useState, useSyncExternalStore } from "react";

const STORAGE_KEY = "equiskill-dismissed-announcement";

function readDismissed() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

const noSubscription = () => () => {};

/** Stays closed in this browser until a different announcement is published. */
export function DismissibleNotice({ id, message }: { id: string; message: string }) {
  const [closed, setClosed] = useState(false);
  // On the server the saved choice is unknown, so treat it as dismissed: a closed notice never flashes up.
  const dismissedId = useSyncExternalStore(noSubscription, readDismissed, () => id);
  if (closed || dismissedId === id) return null;

  return (
    <section aria-label="Announcement" className="mb-5 flex items-start justify-between gap-3 border-2 border-link bg-panel p-3">
      <p className="min-w-0 text-sm break-words">
        <strong>Announcement:</strong> {message}
      </p>
      <button
        type="button"
        className="btn-outline shrink-0"
        aria-label="Close announcement"
        onClick={() => {
          setClosed(true);
          try {
            localStorage.setItem(STORAGE_KEY, id);
          } catch {
            // Storage can be blocked; the notice still closes on this page.
          }
        }}
      >
        Close
      </button>
    </section>
  );
}
