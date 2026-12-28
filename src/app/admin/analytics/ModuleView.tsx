"use client";

import { ReportSections } from "@/components/reports/ReportBlocks";
import { ErrorNotice, Loading } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import type { ReportSection } from "@/lib/reports/blocks";
import { useApi } from "@/lib/useApi";

interface Answer {
  filters: [name: string, value: string][];
  sections: ReportSection[];
  generated_at: string;
}

/** What the figures cover and when they were read, with a way to read them again. */
export function Applied({ filters, at, onRefresh, loading }: { filters: Answer["filters"]; at: string; onRefresh: () => void; loading: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p className="min-w-0 break-words">
        <strong>Showing:</strong> {filters.map(([, value]) => value).join(", ")}. Read at {formatDateTime(at)}.
      </p>
      <button type="button" className="btn-outline" onClick={onRefresh} disabled={loading}>{loading ? "Reading" : "Refresh figures"}</button>
    </div>
  );
}

export function ModuleView({ query }: { query: string }) {
  const { data, error, loading, reload } = useApi<Answer>(`/api/admin/analytics?${query}`);
  if (error) return <ErrorNotice message={error} onRetry={reload} />;
  if (!data) return <Loading label="Working out the figures" />;
  return (
    <div aria-busy={loading}>
      <Applied filters={data.filters} at={data.generated_at} onRefresh={reload} loading={loading} />
      <ReportSections sections={data.sections} />
    </div>
  );
}
