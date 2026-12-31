"use client";

import type { ReactNode } from "react";
import type { TKey } from "@/i18n/en";
import { useLocale } from "@/i18n/LocaleContext";

/** A part of the page that screen readers list by name, named in the visitor's language. */
export function LocalLandmark({ as: Tag, labelKey, className, children }: { as: "nav" | "section"; labelKey: TKey; className?: string; children: ReactNode }) {
  const { t } = useLocale();
  return <Tag aria-label={t(labelKey)} className={className}>{children}</Tag>;
}
