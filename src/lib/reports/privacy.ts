import type { Value } from "@/lib/reports/blocks";

// The one place where small groups are hidden. Everything built from people's records goes through it.

export const MIN_GROUP = 5;

/** A number of people. 1 to 4 is hidden. */
export const count = (people: number): Value => (people > 0 && people < MIN_GROUP ? "hidden" : people);

/** A percentage of a group, hidden when the group has fewer than 5 people. */
export function rate(part: number, whole: number): Value {
  if (whole === 0) return "none";
  return whole < MIN_GROUP ? "hidden" : Math.round((part / whole) * 100);
}

/** An average, median or similar taken from this many people. */
export function measure(value: number | null, people: number): Value {
  if (people === 0 || value === null) return "none";
  return people < MIN_GROUP ? "hidden" : Math.round(value * 10) / 10;
}
