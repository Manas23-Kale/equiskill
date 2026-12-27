import { SECTORS, STATES } from "@/lib/reference";

// Shared checks for values sent by the browser. Each returns null when the value is not acceptable.

export function cleanText(value: unknown, min: number, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().replace(/\s+/g, " ");
  return text.length >= min && text.length <= max ? text : null;
}

/** Accepts 10 digits with or without +91, and returns +91XXXXXXXXXX. */
export function cleanMobile(value: unknown): string | null {
  const match = typeof value === "string" && /^(?:\+?91)?([6-9]\d{9})$/.exec(value.replace(/[\s-]/g, ""));
  return match ? `+91${match[1]}` : null;
}

export function cleanEmail(value: unknown): string | null {
  const email = cleanText(value, 5, 120)?.toLowerCase();
  return email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : null;
}

export const cleanState = (value: unknown) =>
  typeof value === "string" && Object.hasOwn(STATES, value) ? value : null;

export const cleanSector = (value: unknown) => SECTORS.find((sector) => sector === value) ?? null;

export const cleanChoice = <T extends string>(value: unknown, choices: readonly T[]): T | null =>
  choices.find((choice) => choice === value) ?? null;

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

/** Trims, removes repeats (ignoring case) and limits a list of skills. */
export function cleanSkills(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const skills = new Map<string, string>();
  for (const item of value) {
    const skill = cleanText(item, 2, 50);
    if (!skill) return null;
    if (!skills.has(skill.toLowerCase())) skills.set(skill.toLowerCase(), skill);
  }
  return skills.size <= 30 ? [...skills.values()] : null;
}

/** Removes emails and phone numbers from free text, so consent to share contact cannot be bypassed. */
export const redactContacts = (text: string) =>
  text.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[removed]").replace(/(?:\+?\d[\s().-]*){10,}/g, "[removed] ").trim();
