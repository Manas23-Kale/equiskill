import "server-only";
import { assertOk } from "@/lib/database";
import { formatDate } from "@/lib/format";
import { cleanSector, cleanState, cleanText, isUuid } from "@/lib/input";
import { STATES } from "@/lib/reference";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** What the report_ functions in supabase/phase9_analytics.sql accept. */
export type DatabaseFilters = Partial<
  Record<"state" | "sector" | "company" | "from" | "to" | "provider" | "program" | "course", string>
>;

export interface ReportFilters {
  database: DatabaseFilters;
  /** What was chosen, in words. Always lists every filter. */
  labels: [name: string, value: string][];
}

type Outcome = { filters: ReportFilters; problem?: undefined } | { problem: string; filters?: undefined };

const isDate = (text: string) => {
  const date = new Date(`${text}T00:00:00Z`);
  return /^20\d{2}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
};

function readPeriod(get: (name: string) => string): { from?: string; to?: string; label: string } | { problem: string } {
  const [from, to, year, month] = [get("from"), get("to"), get("year"), get("month")];
  if (from || to) {
    if ((from && !isDate(from)) || (to && !isDate(to))) return { problem: "Enter each date in full." };
    if (from && to && from > to) return { problem: "The first date must not be after the last date." };
    const label = from && to ? `${formatDate(from)} to ${formatDate(to)}` : from ? `From ${formatDate(from)}` : `Up to ${formatDate(to)}`;
    return { ...(from && { from }), ...(to && { to }), label };
  }
  if (!year) return month ? { problem: "Choose a year as well as the month." } : { label: "All dates" };
  if (!/^20\d{2}$/.test(year)) return { problem: "Choose a year from the list." };
  if (!month) return { from: `${year}-01-01`, to: `${year}-12-31`, label: year };
  if (!/^(0[1-9]|1[0-2])$/.test(month)) return { problem: "Choose a month from the list." };
  const lastDay = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  return { from: `${year}-${month}-01`, to: `${year}-${month}-${lastDay}`, label: `${month}/${year}` };
}

async function companyName(id: string) {
  const { data, error } = await supabaseAdmin.from("companies").select("name, state").eq("id", id).eq("verified", true).maybeSingle();
  assertOk(error, "company");
  return data && `${data.name} (${STATES[data.state] ?? data.state})`;
}

async function offerName(table: "jobs" | "courses", id: string) {
  let query = supabaseAdmin.from(table).select("title, company:companies!inner(verified)").eq("id", id).eq("company.verified", true);
  if (table === "jobs") query = query.eq("listing_type", "program");
  const { data, error } = await query.maybeSingle();
  assertOk(error, "program or course");
  return data && (data.title as string);
}

/** Checks the filters in a web address. The same names are used by the page, the API and the PDF. */
export async function readFilters(params: URLSearchParams): Promise<Outcome> {
  const get = (name: string) => params.get(name)?.trim() ?? "";
  const database: DatabaseFilters = {};

  const state = get("state") && cleanState(get("state"));
  if (state === null) return { problem: "Choose a state from the list." };
  if (state) database.state = state;

  const sector = get("sector") && cleanSector(get("sector"));
  if (sector === null) return { problem: "Choose a sector from the list." };
  if (sector) database.sector = sector;

  const period = readPeriod(get);
  if ("problem" in period) return period;
  if (period.from) database.from = period.from;
  if (period.to) database.to = period.to;

  let company = "All companies";
  if (get("company")) {
    const name = isUuid(get("company")) ? await companyName(get("company")) : null;
    if (!name) return { problem: "Choose a company from the list." };
    database.company = get("company");
    company = name;
  }

  let program = "All programs and courses";
  if (get("program")) {
    const [, kind, id] = /^(provider|program|course):(.+)$/.exec(get("program")) ?? [];
    const name = kind === "provider" ? cleanText(id, 2, 200) : isUuid(id) ? await offerName(kind === "course" ? "courses" : "jobs", id) : null;
    if (!name) return { problem: "Choose a program or course from the list." };
    database[kind as "provider" | "program" | "course"] = kind === "provider" ? name : id;
    program = `${{ provider: "Training provider", program: "Skilling program", course: "Course" }[kind]}: ${name}`;
  }

  return {
    filters: {
      database,
      labels: [
        ["Area", state ? STATES[state] : "Whole country"],
        ["Company", company],
        ["Dates", period.label],
        ["Sector", sector || "All sectors"],
        ["Program or course", program],
      ],
    },
  };
}

interface Named {
  id: string;
  name: string;
}

export interface FilterOptions {
  companies: (Named & { state: string })[];
  providers: string[];
  programs: (Named & { company: string })[];
  courses: (Named & { company: string })[];
  years: number[];
}

export async function getFilterOptions(): Promise<FilterOptions> {
  const { data, error } = await supabaseAdmin.rpc("report_options");
  assertOk(error, "report options");
  const { first_year: first, ...options } = data as Omit<FilterOptions, "years"> & { first_year: number | null };
  const thisYear = new Date().getFullYear();
  const start = Math.min(first ?? thisYear, thisYear);
  return { ...options, years: Array.from({ length: thisYear - start + 1 }, (_, i) => thisYear - i) };
}
