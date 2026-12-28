import "server-only";
import { assertOk } from "@/lib/database";
import { cleanChoice, cleanSector, cleanSkills, cleanText } from "@/lib/input";
import { COURSE_LEVELS } from "@/lib/reference";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Course details only. The course itself is on the employer's website.

export interface Course {
  id: string;
  title: string;
  description: string;
  outcomes: string[];
  duration: string;
  skills: string[];
  sector: string;
  level: string;
  url: string;
  status: "open" | "closed";
}

export interface PublicCourse extends Course {
  company: { name: string };
}

const COLUMNS = "id, title, description, outcomes, duration, skills, sector, level, url, status";
const MAX_LOADED = 500;

export async function getCompanyCourses(companyId: string): Promise<Course[]> {
  const { data, error } = await supabaseAdmin
    .from("courses")
    .select(COLUMNS)
    .eq("company_id", companyId)
    .order("created_at", { ascending: false })
    .limit(MAX_LOADED)
    .overrideTypes<Course[], { merge: false }>();
  assertOk(error, "courses");
  return data ?? [];
}

/** Published courses from verified companies. */
export async function getOpenCourses(): Promise<PublicCourse[]> {
  const { data, error } = await supabaseAdmin
    .from("courses")
    .select(`${COLUMNS}, company:companies!inner(name)`)
    .eq("status", "open")
    .eq("company.verified", true)
    .order("title")
    .limit(MAX_LOADED)
    .overrideTypes<PublicCourse[], { merge: false }>();
  assertOk(error, "open courses");
  return data ?? [];
}

/** Accepts only a full https address with a normal host name, and returns it in its standard form. */
function cleanCourseUrl(value: unknown): string | null {
  const text = cleanText(value, 12, 500);
  if (!text || !URL.canParse(text)) return null;
  const url = new URL(text);
  const isPublicHost = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(url.hostname);
  return url.protocol === "https:" && !url.username && !url.password && isPublicHost && url.href.length <= 500 ? url.href : null;
}

export function cleanCourse(body: Record<string, unknown> | null) {
  const list = Array.isArray(body?.outcomes) ? body.outcomes.map((item) => cleanText(item, 3, 160)) : [];
  const outcomes = list.filter((item) => item !== null);
  const skills = cleanSkills(body?.skills);
  const course = {
    title: cleanText(body?.title, 3, 120),
    description: cleanText(body?.description, 10, 600),
    duration: cleanText(body?.duration, 2, 40),
    sector: cleanSector(body?.sector),
    level: cleanChoice(body?.level, COURSE_LEVELS),
    url: cleanCourseUrl(body?.url),
  };
  if (!course.title) return { problem: "Enter a title of 3 to 120 characters." };
  if (!course.description) return { problem: "Enter a description of 10 to 600 characters." };
  if (outcomes.length === 0 || outcomes.length > 8 || outcomes.length !== list.length) {
    return { problem: "Enter 1 to 8 things learners will get, each 3 to 160 characters." };
  }
  if (!course.duration) return { problem: "Enter how long the course takes, such as 6 weeks." };
  if (!skills || skills.length === 0) return { problem: "Enter 1 to 30 skills of 2 to 50 characters each." };
  if (!course.sector) return { problem: "Choose a sector from the list." };
  if (!course.level) return { problem: "Choose a level from the list." };
  if (!course.url) return { problem: "Enter the course's full web address, starting with https://" };
  return { course: { ...course, outcomes, skills } };
}
