"use client";

import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatNumber } from "@/lib/format";

/** One series, so bars share one colour: the labels carry the meaning. */
export function StatusChart(props: {
  title: string;
  labels: Record<string, string>;
  counts: Record<string, number>;
  /** Column headings for the table view. */
  headings?: [category: string, value: string];
  percent?: boolean;
}) {
  const { title, labels, counts, headings = ["Status", "Records"], percent } = props;
  const show = (value: number) => (percent ? `${value}%` : formatNumber(value));
  const data = Object.entries(labels).map(([status, label]) => ({ label, count: counts[status] ?? 0 }));
  const text = { fill: "var(--ink)", fontSize: 13 };

  return (
    <figure className="min-w-0 border border-line p-3">
      <figcaption className="mb-2 font-semibold">{title}</figcaption>
      <div aria-hidden="true" style={{ height: data.length * 38 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 48, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <XAxis type="number" hide domain={[0, percent ? 100 : "dataMax"]} />
            <YAxis type="category" dataKey="label" width={136} tick={text} tickLine={false} axisLine={{ stroke: "var(--line)" }} />
            <Tooltip
              cursor={{ fill: "var(--panel)" }}
              contentStyle={{ background: "var(--page)", border: "1px solid var(--line)", borderRadius: 0 }}
              labelStyle={{ color: "var(--ink)" }}
              itemStyle={{ color: "var(--ink)" }}
              formatter={(count) => [show(Number(count)), headings[1]]}
            />
            <Bar dataKey="count" fill="var(--chart)" barSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              <LabelList dataKey="count" position="right" formatter={(count) => show(Number(count))} style={{ ...text, fontFamily: "var(--font-geist-mono)" }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm">
        <summary className="link w-fit cursor-pointer">Show as table</summary>
        <table className="data-table mt-2">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              <th scope="col">{headings[0]}</th>
              <th scope="col">{headings[1]}</th>
            </tr>
          </thead>
          <tbody>
            {data.map(({ label, count }) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td className="font-mono">{show(count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
