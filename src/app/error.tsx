"use client";

import { useEffect } from "react";
import { ErrorNotice } from "@/components/ui";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return <ErrorNotice message="Please try again. If the problem continues, come back later." onRetry={retry} />;
}
