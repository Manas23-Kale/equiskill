import { cleanChoice, cleanSkills, cleanText, redactContacts } from "@/lib/input";
import { QUALIFICATIONS } from "@/lib/reference";

/** Checks details typed by a candidate or read from a resume. Contact details are removed from the text. */
export function cleanProfileDetails(body: Record<string, unknown> | null) {
  const summary = cleanText(body?.summary ?? "", 0, 1000);
  const skills = cleanSkills(body?.skills);
  const years = body?.experience_years ?? null;
  const qualification = body?.qualification ? cleanChoice(body.qualification, QUALIFICATIONS) : null;
  if (summary === null) return { problem: "The summary can have up to 1,000 characters." };
  if (!skills) return { problem: "Enter up to 30 skills of 2 to 50 characters each." };
  if (body?.qualification && !qualification) return { problem: "Choose a qualification from the list." };
  if (years !== null && (!Number.isInteger(years) || Number(years) < 0 || Number(years) > 60)) {
    return { problem: "Years of experience must be a whole number from 0 to 60." };
  }
  return {
    qualification,
    experience_years: years as number | null,
    summary: redactContacts(summary),
    skills: skills.map(redactContacts),
  };
}
