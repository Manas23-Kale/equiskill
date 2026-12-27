"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { sendJson } from "@/lib/api";

/** A table-row button that posts one request, then refreshes the page's data. */
export function ActionButton(props: { url: string; payload: object; label: string; describe: string }) {
  const { url, payload, label, describe } = props;
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setState("busy");
    setError(null);
    const { ok, body } = await sendJson(url, "POST", payload);
    setState(ok ? "done" : "idle");
    if (ok) router.refresh();
    else setError(body.error);
  }

  return (
    <>
      <button type="button" className="btn-outline" aria-label={`${label}: ${describe}`} disabled={state !== "idle"} onClick={run}>
        {state === "done" ? "Done" : label}
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-bad">{error}</p>}
    </>
  );
}
