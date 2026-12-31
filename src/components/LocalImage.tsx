"use client";

import Image, { type ImageProps } from "next/image";
import type { TKey } from "@/i18n/en";
import { useLocale } from "@/i18n/LocaleContext";

/** An image whose description is in the visitor's language. */
export function LocalImage({ altKey, ...image }: Omit<ImageProps, "alt"> & { altKey: TKey }) {
  const { t } = useLocale();
  return <Image {...image} alt={t(altKey)} />;
}
