"use client";

import { useState } from "react";

export function LogoutButton() {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  async function logout() {
    setState("busy");
    const response = await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    // A full page load clears any portal data still held in the browser.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (response?.ok) window.location.assign("/");
    else setState("failed");
  }

  return (
    <>
      <button
        type="button"
        onClick={logout}
        disabled={state === "busy"}
        className="min-h-8 border border-on-navy px-3 font-semibold hover:underline"
      >
        Log out
      </button>
      {state === "failed" && <span role="alert">Log out failed. Try again.</span>}
    </>
  );
}
