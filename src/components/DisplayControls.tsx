"use client";

import { Contrast } from "lucide-react";
import { DISPLAY_STORAGE_KEY } from "@/components/displayScript";
import { setLocale, useLocale } from "@/i18n/LocaleContext";
import type { Locale } from "@/i18n/locales";

function save(setting: "textSize" | "contrast", value: string) {
  const { dataset } = document.documentElement;
  dataset[setting] = value;
  try {
    localStorage.setItem(DISPLAY_STORAGE_KEY, JSON.stringify({ textSize: dataset.textSize, contrast: dataset.contrast }));
  } catch {
    // Storage can be blocked; the setting still applies to this page.
  }
}

const TEXT_SIZES = [["A-", "textSmaller", "small"], ["A", "textNormal", "normal"], ["A+", "textLarger", "large"]] as const;
const LANGUAGES: [locale: Locale, short: string, name: string][] = [["en", "EN", "English"], ["hi", "हिं", "हिन्दी"], ["mr", "मर", "मराठी"]];

export function DisplayControls() {
  const { locale, t } = useLocale();
  const button = "min-h-8 min-w-8 pointer-coarse:min-h-10 pointer-coarse:min-w-10 border border-on-navy px-2 font-semibold hover:bg-on-navy hover:text-navy motion-safe:transition-colors motion-safe:duration-200";
  // The buttons of a group share their edges, so that all of the controls fit on one row of a small phone.
  const group = "flex [&>*+*]:-ml-px [&>:focus-visible]:relative";
  return (
    <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:justify-between max-sm:gap-x-1.5">
      <div role="group" aria-label={t("textSize")} className={group}>
        {TEXT_SIZES.map(([sign, label, size]) => (
          <button key={size} type="button" className={button} aria-label={`${sign} ${t(label)}`} onClick={() => save("textSize", size)}>{sign}</button>
        ))}
      </div>
      <button
        type="button"
        className={`${button} flex items-center justify-center`}
        onClick={() => save("contrast", document.documentElement.dataset.contrast === "high" ? "normal" : "high")}
      >
        <Contrast aria-hidden="true" className="size-4 sm:hidden" />
        <span className="max-sm:sr-only">{t("contrast")}</span>
      </button>
      <div role="group" aria-label={t("language")} className={group}>
        {LANGUAGES.map(([code, short, name]) => (
          <button
            key={code}
            type="button"
            lang={code}
            aria-label={`${short} ${name}`}
            aria-pressed={locale === code}
            className={`${button} ${locale === code ? "bg-on-navy text-navy underline" : ""}`}
            onClick={() => setLocale(code)}
          >
            {short}
          </button>
        ))}
      </div>
    </div>
  );
}
