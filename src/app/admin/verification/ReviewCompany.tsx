"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Notice } from "@/components/ui";
import { sendJson } from "@/lib/api";

interface Props {
  id: string;
  name: string;
  /** When the details on screen last changed, so nothing newer is approved unseen. */
  seen: string;
  canApprove: boolean;
}

export function ReviewCompany({ id, name, seen, canApprove }: Props) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approve" | "reject") {
    setBusy(true);
    setError(null);
    const { ok, body } = await sendJson(`/api/admin/companies/${id}`, "POST", { decision, reason, seen });
    if (ok) {
      // The card leaves the queue, so the buttons stay off until it does.
      router.refresh();
    } else {
      setBusy(false);
      setError(body.error);
    }
  }

  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold">
        Reason, needed to reject (the employer sees this)
        <textarea rows={2} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} className="field mt-1 font-normal" />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" aria-label={`Approve: ${name}`} disabled={busy || !canApprove} aria-busy={busy} onClick={() => decide("approve")}>Approve</button>
        <button type="button" className="btn-outline" aria-label={`Reject: ${name}`} disabled={busy || reason.trim().length < 10} onClick={() => decide("reject")}>Reject</button>
      </div>
      {error && <div role="alert"><Notice tone="bad"><p>{error}</p></Notice></div>}
    </div>
  );
}
