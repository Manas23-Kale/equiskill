"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { sendJson } from "@/lib/api";

/** Asks Twilio about unfinished calls, then reloads the log. */
export function RefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);

  function refresh() {
    startTransition(async () => {
      const { ok, body } = await sendJson("/api/admin/calls/sync", "POST");
      setProblem(!ok ? body.error : body.not_checked > 0 ? "Some calls could not be checked with Twilio." : null);
      router.refresh();
    });
  }

  return (
    <div>
      <button type="button" className="btn-outline" disabled={pending} aria-busy={pending} onClick={refresh}>
        {pending ? "Refreshing" : "Refresh call log"}
      </button>
      <p role="status" className="mt-1 text-sm text-bad">{problem}</p>
    </div>
  );
}
