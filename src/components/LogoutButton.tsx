"use client";

import { useState } from "react";
import { useLocale } from "@/i18n/LocaleContext";

export function LogoutButton() {
  const { t } = useLocale();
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
        aria-busy={state === "busy"}
        className="min-h-9.5 rounded-full border border-on-navy px-4 font-semibold hover:bg-on-navy hover:text-navy active:scale-97 disabled:cursor-not-allowed disabled:opacity-60 motion-safe:transition motion-safe:duration-200 motion-reduce:active:scale-100 pointer-coarse:min-h-11"
      >
        {t("logOut")}
      </button>
      {state === "failed" && <span role="alert">{t("logOutFailed")}</span>}
    </>
  );
}
