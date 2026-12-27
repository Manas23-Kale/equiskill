"use client";

import { useCallback, useEffect, useState } from "react";

interface Result<T> {
  key: string;
  data: T | null;
  error: string | null;
}

/** GETs JSON. While a new URL loads, the previous data stays available so the page does not jump. */
export function useApi<T>(url: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);
  const key = `${attempt}:${url}`;

  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok || !body) throw new Error(body?.error ?? "The server did not respond correctly.");
        setResult({ key, data: body as T, error: null });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message = error instanceof TypeError ? "Could not reach the server." : (error as Error).message;
        setResult({ key, data: null, error: message });
      });
    return () => controller.abort();
  }, [key, url]);

  const loading = result?.key !== key;
  return {
    data: result?.data ?? null,
    error: loading ? null : result.error,
    loading,
    reload: useCallback(() => setAttempt((n) => n + 1), []),
  };
}
