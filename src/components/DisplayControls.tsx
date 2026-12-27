"use client";

import { DISPLAY_STORAGE_KEY } from "@/components/displayScript";

function save(setting: "textSize" | "contrast", value: string) {
  const { dataset } = document.documentElement;
  dataset[setting] = value;
  try {
    localStorage.setItem(DISPLAY_STORAGE_KEY, JSON.stringify({ textSize: dataset.textSize, contrast: dataset.contrast }));
  } catch {
    // Storage can be blocked; the setting still applies to this page.
  }
}

export function DisplayControls() {
  const button = "min-h-8 min-w-8 border border-on-navy px-2 font-semibold hover:underline";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Text size" className="flex gap-1">
        <button type="button" className={button} aria-label="A- Decrease text size" onClick={() => save("textSize", "small")}>
          A-
        </button>
        <button type="button" className={button} aria-label="A Normal text size" onClick={() => save("textSize", "normal")}>
          A
        </button>
        <button type="button" className={button} aria-label="A+ Increase text size" onClick={() => save("textSize", "large")}>
          A+
        </button>
      </div>
      <button
        type="button"
        className={button}
        onClick={() => save("contrast", document.documentElement.dataset.contrast === "high" ? "normal" : "high")}
      >
        High contrast on/off
      </button>
    </div>
  );
}
