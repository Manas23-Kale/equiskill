"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useState } from "react";
import { ReportChart } from "@/components/reports/ReportCharts";
import { Notice, Section, TableScroll } from "@/components/ui";
import { show, type Block, type ReportSection, type Value } from "@/lib/reports/blocks";

/** Draws the sections that the server built. The PDF is drawn from the same ones. */
export function ReportSections({ sections }: { sections: ReportSection[] }) {
  return sections.map((section) => (
    <Section key={section.title} title={section.title}>
      {section.intro && <p className="mb-3 max-w-3xl text-sm">{section.intro}</p>}
      <div className="space-y-5">
        {section.blocks.map((block, i) => (
          <div key={i}>
            <BlockView block={block} />
            {"note" in block && block.note && <p className="mt-2 max-w-4xl text-sm text-muted">{block.note}</p>}
          </div>
        ))}
      </div>
    </Section>
  ));
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "note":
      return <Notice title={block.title}>{block.text && <p>{block.text}</p>}</Notice>;
    case "kpis":
      return (
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
          {block.items.map((item) => (
            <div key={item.label} className="flex min-w-0 flex-col lift border border-line border-t-4 border-t-link p-3">
              <dt className="text-sm font-semibold">{item.label}</dt>
              <dd className="font-mono text-xl font-bold break-words sm:text-2xl">{item.value}</dd>
              {item.note && <dd className="text-xs text-muted">{item.note}</dd>}
            </div>
          ))}
        </dl>
      );
    case "bars":
      return (
        <ReportChart shape="bars" title={block.title} heading={block.headings[0]} names={[block.headings[1]]} format={block.format}
          rows={block.rows.map(({ label, value }) => ({ label, values: [value] }))} />
      );
    case "series":
      return <ReportChart {...block} />;
    case "heat":
      return <HeatTable block={block} />;
    case "table":
      return <SortableTable block={block} />;
  }
}

function HeatTable({ block }: { block: Extract<Block, { kind: "heat" }> }) {
  const numbers = block.rows.flatMap((row) => row.values).filter((value) => typeof value === "number");
  const max = block.format === "percent" ? 100 : Math.max(1, ...numbers);
  return (
    <TableScroll label={block.title}>
      <table className="data-table min-w-160">
        <caption>{block.title}. A stronger colour is a higher figure.</caption>
        <thead>
          <tr>
            <th scope="col">{block.heading}</th>
            {block.columns.map((column) => <th key={column} scope="col">{column}</th>)}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="whitespace-nowrap">{row.label}</th>
              {row.values.map((value, i) => (
                <td key={i} className="font-mono" style={typeof value === "number" ? { background: `color-mix(in srgb, var(--chart) ${Math.round((value / max) * 45)}%, var(--page))` } : undefined}>
                  {show(value, block.format)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

/** Figures sort by size, with hidden and missing ones always last. */
function compare(a: Value | string, b: Value | string, isFigure: boolean, down: boolean): number {
  if (isFigure && (typeof a !== "number" || typeof b !== "number")) return Number(typeof a !== "number") - Number(typeof b !== "number");
  const order = typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b));
  return down ? -order : order;
}

function SortableTable({ block }: { block: Extract<Block, { kind: "table" }> }) {
  const [sort, setSort] = useState<{ column: number; down: boolean } | null>(null);
  const rows = sort
    ? [...block.rows].sort((a, b) => compare(a[sort.column], b[sort.column], !!block.columns[sort.column].format, sort.down))
    : block.rows;

  return (
    <TableScroll label={block.title}>
      <table className={`data-table ${block.columns.length > 4 ? "min-w-200" : "min-w-120"}`}>
        <caption>{block.title}</caption>
        <thead>
          <tr>
            {block.columns.map((column, i) => {
              const Icon = sort?.column !== i ? ArrowUpDown : sort.down ? ArrowDown : ArrowUp;
              return (
                <th key={column.label} scope="col" aria-sort={sort?.column === i ? (sort.down ? "descending" : "ascending") : undefined} className="on-navy">
                  <button type="button" className="inline-flex min-h-6 items-start gap-1 text-left font-bold underline-offset-2 hover:underline pointer-coarse:min-h-11 pointer-coarse:items-center"
                    onClick={() => setSort({ column: i, down: sort?.column === i ? !sort.down : !!column.format })}>
                    {column.label}
                    <Icon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, n) => (
            <tr key={n}>
              {row.map((cell, i) => {
                const format = block.columns[i].format;
                const text = format ? show(cell as Value, format) : cell;
                return i === 0 ? <th key={i} scope="row">{text}</th> : <td key={i} className={format && "font-mono"}>{text}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}
