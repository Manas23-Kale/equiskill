import { formatInr, formatNumber } from "@/lib/format";

// Every report is a list of these blocks, built once on the server. The page draws them as charts
// and tables, and the PDF draws the same ones, so the two can never disagree.

/** A figure, or why there is none: see privacy.ts. */
export type Value = number | "hidden" | "early" | "none";
export type Format = "number" | "percent" | "inr" | "days" | "score" | "ratio";

export type Block =
  | { kind: "kpis"; items: { label: string; value: string; note?: string }[] }
  | { kind: "bars"; title: string; headings: [string, string]; format: Format; rows: { label: string; value: Value }[]; note?: string }
  | { kind: "series"; shape: "line" | "bars"; title: string; heading: string; format: Format; names: string[]; rows: { label: string; values: Value[] }[]; note?: string }
  | { kind: "heat"; title: string; heading: string; format: Format; columns: string[]; rows: { label: string; values: Value[] }[]; note?: string }
  /** A column with a format holds Values; the others hold text. */
  | { kind: "table"; title: string; columns: { label: string; format?: Format }[]; rows: (Value | string)[][]; note?: string }
  | { kind: "note"; title: string; text?: string };

export interface ReportSection {
  title: string;
  intro?: string;
  blocks: Block[];
}

const WORDS = { hidden: "Under 5", early: "Too early", none: "No data" };

export function show(value: Value, format: Format): string {
  if (typeof value === "string") return WORDS[value];
  if (format === "percent") return `${value}%`;
  if (format === "inr") return formatInr(value);
  if (format === "days") return `${formatNumber(value)} ${value === 1 ? "day" : "days"}`;
  return formatNumber(value);
}

export const HIDDEN_NOTE =
  "Under 5: fewer than 5 people, so the figure is hidden. Too early: too few people have had time to reach the milestone.";

/** Limits of the records behind every report. Shown on the analytics page and in every PDF. */
export const DATA_NOTES = [
  "Certificates: one counts for a course only when its title is the same as the course's, ignoring capitals and outer spaces. Similar titles are not matched, so course figures are approximate and can be too low. Certificates are not checked.",
  "Batches: a batch is the month a person's record was created here, not the day training began.",
  "Reasons people are not in work: these are worked out from records. Nobody was asked.",
  "Outcomes: work, pay and months in work are as last recorded by the person, their employer or a reviewer. They do not move on by themselves.",
];

/** "2026-03" becomes "03/2026". */
export const monthLabel = (month: string) => month.split("-").reverse().join("/");

/** Every month from the first to the last, so a chart's time axis has no missing steps. */
export function everyMonth(months: string[]): string[] {
  const all: string[] = [];
  const last = months.at(-1) ?? "";
  for (let month = months[0] ?? ""; month && month <= last; ) {
    all.push(month);
    const [year, number] = month.split("-").map(Number);
    month = number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, "0")}`;
  }
  return all;
}
