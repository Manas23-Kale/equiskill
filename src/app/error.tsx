"use client";

import { useEffect } from "react";
import { ErrorNotice } from "@/components/ui";
import { T } from "@/i18n/LocaleContext";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return <ErrorNotice message={<T k="errorPage" />} onRetry={retry} />;
}
