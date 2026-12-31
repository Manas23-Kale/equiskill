"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ErrorNotice, Loading, Notice } from "@/components/ui";
import { sendJson } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useApi } from "@/lib/useApi";

interface AnnouncementsResponse {
  announcements: { id: string; message: string; active: boolean; created_at: string }[];
}

export function AnnouncementManager() {
  const { data, error, loading, reload } = useApi<AnnouncementsResponse>("/api/admin/announcements");
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function send(method: "POST" | "DELETE", success: string) {
    setBusy(true);
    const { ok, body } = await sendJson("/api/admin/announcements", method, method === "POST" ? { message } : undefined);
    setResult({ ok, text: ok ? success : body.error });
    if (ok) {
      if (method === "POST") setMessage("");
      reload();
      // The bar at the top of this page shows the announcement too.
      router.refresh();
    }
    setBusy(false);
  }

  if (error) return <ErrorNotice message={error} onRetry={reload} />;
  if (!data) return <Loading label="Loading announcements" />;

  // Newest first, so the first active one is what visitors see.
  const shown = data.announcements.find((item) => item.active);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2" aria-busy={loading}>
      <form
        className="space-y-3 border border-line p-4"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          send("POST", "The announcement is now showing.");
        }}
      >
        <label htmlFor="announcement" className="block text-sm font-semibold">New announcement</label>
        <textarea
          id="announcement"
          className="field"
          rows={4}
          maxLength={300}
          required
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          aria-describedby="announcement-help"
        />
        <p id="announcement-help" className="text-sm text-muted">
          {message.length} of 300 characters. Everyone can read this. It replaces the announcement now showing.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn" disabled={busy} aria-busy={busy}>Publish</button>
          <button
            type="button"
            className="btn-outline"
            disabled={busy || !shown}
            onClick={() => send("DELETE", "No announcement is showing now.")}
          >
            Stop showing
          </button>
        </div>
        <div role="status">{result && <Notice tone={result.ok ? "good" : "bad"}><p>{result.text}</p></Notice>}</div>
      </form>

      {data.announcements.length === 0 ? (
        <Notice title="No announcements yet." />
      ) : (
        <table className="data-table">
          <caption>Recent announcements</caption>
          <thead>
            <tr>
              <th scope="col">Message</th>
              <th scope="col">Date</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.announcements.map((item) => (
              <tr key={item.id}>
                <td className="break-words">{item.message}</td>
                <td>{formatDate(item.created_at)}</td>
                <td>{item === shown ? <strong>Showing</strong> : "Not showing"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
