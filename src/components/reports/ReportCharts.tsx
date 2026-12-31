"use client";

import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { show, type Format, type Value } from "@/lib/reports/blocks";

/** Colour and dash per series, so lines can be told apart without colour. */
const STYLES = [
  { color: "var(--chart)", dash: undefined },
  { color: "var(--chart-2)", dash: "8 4" },
  { color: "var(--chart-3)", dash: "2 4" },
];
const TEXT = { fill: "var(--ink)", fontSize: 12 };
const FIGURE = { ...TEXT, fontFamily: "var(--font-geist-mono)" };
const TOOLTIP = {
  contentStyle: { background: "var(--page)", border: "1px solid var(--line)", borderRadius: 0 },
  labelStyle: { color: "var(--ink)" },
  itemStyle: { color: "var(--ink)" },
};

interface Props {
  title: string;
  heading: string;
  format: Format;
  names: string[];
  rows: { label: string; values: Value[] }[];
  shape: "line" | "bars";
}

/** A bar or line chart with one to three series, and the same figures as a table. */
export function ReportChart({ title, heading, format, names, rows, shape }: Props) {
  const data = rows.map((row) => ({
    label: row.label,
    ...Object.fromEntries(row.values.flatMap((value, i) => [
      [`v${i}`, typeof value === "number" ? value : shape === "line" ? null : 0],
      [`t${i}`, show(value, format)],
    ])),
  }));
  // Tooltips say "Under 5" where a figure is hidden, not 0.
  const tip = (_value: unknown, name: unknown, item: { dataKey?: unknown; payload?: Record<string, unknown> }) =>
    [String(item.payload?.[String(item.dataKey).replace("v", "t")] ?? ""), String(name)] as [string, string];

  return (
    <figure className="min-w-0 border border-line p-3">
      <figcaption className="mb-2 font-semibold">{title}</figcaption>
      {names.length > 1 && (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {names.map((name, i) => (
            <li key={name} className="flex items-center gap-1.5">
              <svg aria-hidden="true" width={shape === "line" ? 22 : 12} height="10">
                {shape === "line"
                  ? <line x1="0" y1="5" x2="22" y2="5" stroke={STYLES[i].color} strokeWidth="3" strokeDasharray={STYLES[i].dash} />
                  : <rect width="12" height="10" fill={STYLES[i].color} />}
              </svg>
              {name}
            </li>
          ))}
        </ul>
      )}
      <div aria-hidden="true" style={{ height: shape === "line" ? 260 : rows.length * (24 + names.length * 15) }}>
        <ResponsiveContainer width="100%" height="100%">
          {shape === "line" ? (
            <LineChart data={data} margin={{ top: 5, right: 12, bottom: 0, left: 0 }} accessibilityLayer={false}>
              <CartesianGrid stroke="var(--line)" strokeOpacity={0.4} vertical={false} />
              <XAxis dataKey="label" tick={TEXT} tickLine={false} axisLine={{ stroke: "var(--line)" }} minTickGap={16} />
              <YAxis width={48} tick={FIGURE} tickLine={false} axisLine={false} allowDecimals={false} domain={[0, format === "percent" ? 100 : "auto"]} tickFormatter={(value) => show(Number(value), format)} />
              <Tooltip {...TOOLTIP} formatter={tip} />
              {names.map((name, i) => (
                <Line key={name} name={name} dataKey={`v${i}`} stroke={STYLES[i].color} strokeDasharray={STYLES[i].dash} strokeWidth={2} dot={{ r: 3, fill: STYLES[i].color, strokeDasharray: "none" }} isAnimationActive={false} />
              ))}
            </LineChart>
          ) : (
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 66, bottom: 0, left: 0 }} barGap={2} accessibilityLayer={false}>
              <XAxis type="number" hide domain={[0, format === "percent" ? 100 : "dataMax"]} />
              <YAxis type="category" dataKey="label" width={140} interval={0} tick={TEXT} tickLine={false} axisLine={{ stroke: "var(--line)" }} />
              <Tooltip {...TOOLTIP} cursor={{ fill: "var(--panel)" }} formatter={tip} />
              {names.map((name, i) => (
                <Bar key={name} name={name} dataKey={`v${i}`} fill={STYLES[i].color} barSize={names.length > 1 ? 13 : 18} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                  <LabelList dataKey={`t${i}`} position="right" style={FIGURE} />
                </Bar>
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm">
        <summary className="link w-fit cursor-pointer">Show as table</summary>
        <div role="region" aria-label={`${title}, table`} tabIndex={0} className="overflow-x-auto">
          <table className="data-table mt-2">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>
                <th scope="col">{heading}</th>
                {names.map((name) => <th key={name} scope="col">{name}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, n) => (
                <tr key={n}>
                  <th scope="row">{row.label}</th>
                  {row.values.map((value, i) => <td key={i} className="font-mono">{show(value, format)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
