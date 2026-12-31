"use client";

import { useState } from "react";
import { ErrorNotice, Loading, Notice } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { STATES } from "@/lib/reference";
import { CATEGORIES, PRIORITIES, SORTS, TARGETS, type Recommendation } from "@/lib/reports/recommendationTypes";
import { useApi } from "@/lib/useApi";
import { Applied } from "./ModuleView";

interface Answer {
  filters: [name: string, value: string][];
  total: number;
  items: Recommendation[];
  states: string[];
  sectors: string[];
  generated_at: string;
}

const PRIORITY_TONE = { High: "border-bad text-bad", Medium: "border-warn text-warn", Low: "border-line text-ink" };
const START = { category: "", priority: "", target: "", in_state: "", in_sector: "", sort: "score" };

export function Recommendations({ query }: { query: string }) {
  const [choices, setChoices] = useState(START);
  const picked = new URLSearchParams(Object.entries(choices).filter(([, value]) => value));
  const { data, error, loading, reload } = useApi<Answer>(`/api/admin/recommendations?${query}&${picked}`);

  const select = (name: keyof typeof START, label: string, all: string | null, options: [value: string, label: string][]) => (
    <label className="block min-w-0 text-sm font-semibold">
      {label}
      <select value={choices[name]} className="field mt-1 font-normal" onChange={(event) => setChoices({ ...choices, [name]: event.target.value })}>
        {all && <option value="">{all}</option>}
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
  const same = (values: readonly string[]) => values.map((value): [string, string] => [value, value]);

  if (error) return <ErrorNotice message={error} onRetry={reload} />;
  if (!data) return <Loading label="Working out recommendations" />;
  return (
    <div aria-busy={loading}>
      <Applied filters={data.filters} at={data.generated_at} onRefresh={reload} loading={loading} />
      <section className="mt-7">
        <h2 className="mb-3 border-b-2 border-link pb-1 text-xl font-bold">Recommendations</h2>
        <p className="mb-3 max-w-3xl text-sm">
          Made by fixed rules from the figures for the filters above, not by an AI model. Each one shows the figure and the limit
          that produced it. Check the local situation before acting.
        </p>
        <details className="mb-3 text-sm">
          <summary className="link w-fit cursor-pointer">How the priority score works</summary>
          <p className="mt-2 max-w-3xl">
            Up to 70 points for how far the figure is past the limit, and up to 30 for how many people, jobs or applications are
            affected. High is 60 or more, Medium is 35 to 59, and Low is below 35. Percentages about people need at least 10 results.
          </p>
        </details>
        <div className="mb-4 grid gap-3 border border-line bg-panel p-3 sm:grid-cols-2 lg:grid-cols-3">
          {select("category", "Category", "All categories", same(CATEGORIES))}
          {select("priority", "Priority", "All priorities", same(PRIORITIES))}
          {select("target", "About", "Anything", Object.entries(TARGETS))}
          {select("in_state", "State", "All states", data.states.map((code) => [code, STATES[code] ?? code]))}
          {select("in_sector", "Sector", "All sectors", same(data.sectors))}
          {select("sort", "Sort by", null, Object.entries(SORTS))}
        </div>
        <p role="status" className="mb-3 text-sm font-semibold">
          Showing {formatNumber(data.items.length)} of {formatNumber(data.total)} recommendations
        </p>
        {data.items.length === 0 ? (
          <Notice title={data.total === 0 ? "No rule fired for these filters." : "No recommendation matches these choices."}>
            <p>{data.total === 0 ? "Figures are within the limits, or there are too few records to judge." : "Choose fewer options above."}</p>
          </Notice>
        ) : (
          <ol className="space-y-3">
            {data.items.map((item) => (
              <li key={item.id} className="lift border border-line p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="min-w-0 font-bold break-words">{item.title}</h3>
                  <span className={`border px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap ${PRIORITY_TONE[item.priority]}`}>
                    {item.priority} priority, {item.score}/100
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted">
                  {[item.category, TARGETS[item.target.type], item.state && (STATES[item.state] ?? item.state), item.sector].filter(Boolean).join(", ")}
                </p>
                <p className="mt-2 text-sm"><strong>Why:</strong> {item.why}</p>
                <p className="mt-1 text-sm"><strong>Next step:</strong> {item.action}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
