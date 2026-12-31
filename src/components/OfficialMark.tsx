"use client";

import Image from "next/image";
import { useState } from "react";
import type { TKey } from "@/i18n/en";
import { useLocale } from "@/i18n/LocaleContext";

type Props = { src: string; altKey: TKey; width: number; height: number; card: boolean };

/** One header mark. If its file cannot be loaded it is left out, and the browser console says so in development. */
export function OfficialMark({ src, altKey, width, height, card }: Props) {
  const { t } = useLocale();
  const [failed, setFailed] = useState(false);

  function fail() {
    if (process.env.NODE_ENV === "development") {
      console.error(`Header image ${src} did not load. Check that public${src} exists and matches src/lib/brand.ts.`);
    }
    setFailed(true);
  }

  if (failed) return null;
  return (
    <Image
      // The image can fail before React is ready to hear onError, so look at it once on arrival too.
      ref={(img) => {
        if (img?.complete && img.naturalWidth === 0) fail();
      }}
      onError={fail}
      src={src}
      alt={t(altKey)}
      width={width}
      height={height}
      loading="eager"
      className={`h-9 w-auto shrink-0 sm:h-11 ${card ? "rounded bg-white px-1 py-0.5 sm:px-1.5" : ""}`}
    />
  );
}
