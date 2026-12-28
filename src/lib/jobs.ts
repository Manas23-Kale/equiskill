import "server-only";
import { getOpenCourses } from "@/lib/courses";
import { isMissingSchema, loadOrSetup } from "@/lib/database";
import { supabaseClient } from "@/lib/supabaseClient";

export interface Job {
  id: string;
  title: string;
  sector: string;
  state: string;
  district: string;
  min_salary: number | null;
  max_salary: number | null;
  company: { id: string; name: string };
  // Absent until the Phase 5 migration is run.
  listing_type?: string;
  required_skills?: string[];
  description?: string | null;
}

export interface JobFilters {
  ids?: string[];
  search?: string;
  district?: string;
  state?: string;
  sector?: string;
  type?: string;
}

const COLUMNS = "id, title, sector, state, district, min_salary, max_salary, company:companies!inner(id, name)";
// Characters with a meaning in search patterns.
const plain = (text: string) => text.replace(/[%_\\*]/g, " ").trim().slice(0, 60);

/** Open listings from verified companies, ordered by title. Public data, read with the public key. */
export async function findJobs(filters: JobFilters, from: number, count: number): Promise<Job[]> {
  // RLS enforces the open and verified rules too; stating them keeps the query clear.
  function load(columns: string, hasTypes: boolean) {
    let query = supabaseClient.from("jobs").select(columns).eq("status", "open").eq("company.verified", true);
    if (filters.ids) query = query.in("id", filters.ids);
    if (filters.search) query = query.ilike("title", `%${plain(filters.search)}%`);
    if (filters.district) query = query.ilike("district", `%${plain(filters.district)}%`);
    if (filters.state) query = query.eq("state", filters.state);
    if (filters.sector) query = query.eq("sector", filters.sector);
    if (filters.type && hasTypes) query = query.eq("listing_type", filters.type);
    return query.order("title").order("id").range(from, from + count - 1).overrideTypes<Job[], { merge: false }>();
  }

  let result = await load(`${COLUMNS}, listing_type, required_skills, description`, true);
  // The newest columns are missing until the Phase 5 migration is run.
  if (isMissingSchema(result.error)) result = await load(COLUMNS, false);
  if (result.error) throw new Error(`jobs: ${result.error.message}`);
  return result.data;
}

const MAX_COMPARED = 1000;

/** Compares a candidate's skills with what open jobs in the sector ask for. Counts only, no estimates. */
export async function getSkillGaps(sector: string, skills: string[]) {
  const listings = await findJobs({ sector }, 0, MAX_COMPARED);
  const owned = new Set(skills.map((skill) => skill.trim().toLowerCase()));
  const jobs = listings.filter((job) => job.listing_type !== "program" && job.required_skills?.length);

  const demand = new Map<string, { skill: string; jobs: number; owned: boolean }>();
  for (const job of jobs) {
    for (const [key, skill] of new Map(job.required_skills?.map((name) => [name.trim().toLowerCase(), name]))) {
      const row = demand.get(key) ?? { skill, jobs: 0, owned: owned.has(key) };
      row.jobs += 1;
      demand.set(key, row);
    }
  }
  const rows = [...demand.values()].sort((a, b) => b.jobs - a.jobs || a.skill.localeCompare(b.skill));

  const missing = new Set(rows.filter((row) => !row.owned).map((row) => row.skill.toLowerCase()));
  const { data: external } = await loadOrSetup(getOpenCourses);
  const teachesMissing = (skills: string[]) => skills.filter((skill) => missing.has(skill.trim().toLowerCase()));
  const courses = (external ?? [])
    .map((course) => ({ course, teaches: teachesMissing(course.skills) }))
    .filter(({ teaches }) => teaches.length > 0)
    .sort((a, b) => b.teaches.length - a.teaches.length);
  const programs = listings
    .filter((job) => job.listing_type === "program")
    .map((job) => ({ job, teaches: teachesMissing(job.required_skills ?? []) }))
    .filter(({ teaches }) => teaches.length > 0)
    .sort((a, b) => b.teaches.length - a.teaches.length);
  return { jobCount: jobs.length, rows, programs, courses };
}
