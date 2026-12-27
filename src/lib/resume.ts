import { redactContacts } from "@/lib/input";
import { QUALIFICATIONS, SECTOR_SKILLS } from "@/lib/reference";

export interface ResumeDetails {
  qualification: string;
  experienceYears: number | null;
  skills: string[];
  summary: string;
}

const QUALIFICATION_PATTERNS: Record<(typeof QUALIFICATIONS)[number], RegExp> = {
  "Class 10": /\b(class 10|10th|ssc|matric(ulation)?)\b/i,
  "Class 12": /\b(class 12|12th|hsc|intermediate|higher secondary)\b/i,
  ITI: /\b(iti|industrial training institute)\b/i,
  Diploma: /\b(diploma|polytechnic)\b/i,
  Graduate: /\b(bachelor|b\.? ?(a|sc|com|tech|e|ca|ba)\b\.?|graduate|degree)/i,
  Postgraduate: /\b(master|m\.? ?(a|sc|com|tech|e|ca|ba)\b\.?|post ?-?graduate)/i,
};

const HEADINGS =
  /^(professional |career |personal |technical |key |core |work |academic )?(summary|objective|profile|about me|skills|education|qualifications?|experience|employment|projects?|certifications?|languages|details|declaration|references|hobbies|interests)( summary| history| details)?\s*:?$/i;

/** Returns the lines under the first heading that matches, up to the next heading. */
function section(lines: string[], heading: RegExp): string[] {
  const start = lines.findIndex((line) => HEADINGS.test(line) && heading.test(line));
  if (start === -1) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => HEADINGS.test(line));
  return end === -1 ? rest : rest.slice(0, end);
}

/** Simple rules, not AI: the result is a draft that the candidate checks and edits before saving. */
export function parseResume(text: string): ResumeDetails {
  const lines = text.split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  const all = lines.join("\n").toLowerCase();

  const known = [...new Set(Object.values(SECTOR_SKILLS).flat())].filter((skill) => all.includes(skill.toLowerCase()));
  const listed = section(lines, /skills/i)
    .join("\n")
    .split(/[\n,;|•●▪·]+/)
    .map((item) => redactContacts(item.replace(/^[-*–\s]+/, "").replace(/\.$/, "")))
    .filter((item) => item.length >= 2 && item.length <= 50 && !item.includes("[removed]"));
  const skills = new Map([...known, ...listed].map((skill) => [skill.toLowerCase(), skill]));

  // Listed from lowest to highest, so the last match is the highest qualification.
  const qualification = QUALIFICATIONS.findLast((name) => QUALIFICATION_PATTERNS[name].test(text)) ?? "";
  const years = /(\d{1,2})\s*\+?\s*(?:years?|yrs?)[^\n]{0,30}experience|experience[^\n]{0,30}?(\d{1,2})\s*\+?\s*(?:years?|yrs?)/i.exec(text);

  return {
    qualification,
    experienceYears: years ? Math.min(60, Number(years[1] ?? years[2])) : null,
    skills: [...skills.values()].slice(0, 30),
    summary: redactContacts(section(lines, /summary|objective|profile|about/i).join(" ")).slice(0, 1000),
  };
}

/** Reads text from a file in the browser. The file is never sent to the server. */
export async function readResumeFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".txt")) return file.text();
  if (name.endsWith(".pdf")) {
    const { extractText } = await import("unpdf");
    return (await extractText(new Uint8Array(await file.arrayBuffer()))).text.join("\n");
  }
  if (name.endsWith(".docx")) {
    const { default: mammoth } = await import("mammoth");
    return (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  }
  throw new Error("Choose a PDF, DOCX or TXT file.");
}
