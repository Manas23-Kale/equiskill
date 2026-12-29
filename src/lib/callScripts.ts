import { escapeMarkup } from "./escape";

// What a follow-up call says. Shared by the call route and the reviewer's form, so the preview is
// exactly what is read out.

export const MAX_CALL_MESSAGE = 500;

export const CALL_LANGUAGES = { "en-IN": "English (India)", "hi-IN": "Hindi (India)" } as const;
export type CallLanguage = keyof typeof CALL_LANGUAGES;
export type Contact = "primary" | "secondary";

export const isCallLanguage = (value: unknown): value is CallLanguage => typeof value === "string" && Object.hasOwn(CALL_LANGUAGES, value);

interface Person {
  name: string | null;
  sidhId: string;
}

const TITLES = /^(mr|mrs|ms|miss|dr|shri|smt|kumari|km)\.?$/i;

/** The first name only, or the ID when there is no usable name. */
function greetingName({ name, sidhId }: Person): string {
  const first = name?.trim().split(/\s+/).find((word) => /\p{L}/u.test(word) && !TITLES.test(word));
  return first ? first.slice(0, 40) : sidhId;
}

const DEFAULTS: Record<CallLanguage, (name: string) => string> = {
  "en-IN": (name) =>
    `Hello ${name}. This is an automated follow-up call from EquiSkill about your training and employment. ` +
    "Please log in to EquiSkill and check that your record is up to date. " +
    "We will never ask for your OTP or bank details on a call. Thank you.",
  "hi-IN": (name) =>
    `नमस्ते ${name}। यह EquiSkill की ओर से आपके प्रशिक्षण और रोज़गार के बारे में एक स्वचालित कॉल है। ` +
    "कृपया EquiSkill पर लॉग इन करें और देख लें कि आपकी जानकारी सही है। " +
    "हम कॉल पर कभी आपका ओटीपी या बैंक की जानकारी नहीं माँगते। धन्यवाद।",
};

export const defaultMessage = (person: Person, language: CallLanguage) => DEFAULTS[language](greetingName(person));

/** Someone else may answer the secondary number, so this must not mention training, work or a name. */
export const SECONDARY_MESSAGES: Record<CallLanguage, string> = {
  "en-IN":
    "Hello. This is an automated message from EquiSkill. We are trying to reach a person who gave this number as a contact. " +
    "Please ask them to log in to EquiSkill. You do not need to do anything else. Thank you.",
  "hi-IN":
    "नमस्ते। यह EquiSkill की ओर से एक स्वचालित संदेश है। हम उस व्यक्ति से संपर्क करना चाहते हैं जिन्होंने यह नंबर संपर्क के लिए दिया है। " +
    "कृपया उनसे EquiSkill पर लॉग इन करने को कहें। आपको और कुछ नहीं करना है। धन्यवाद।",
};

/** Trimmed, with only characters that XML allows. */
export const cleanMessage = (text: string) =>
  text.replace(/\r\n?/g, "\n").replace(/[^\t\n\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "").trim();

export const callTwiml = (message: string, language: CallLanguage) =>
  `<Response><Pause length="1"/><Say language="${language}">${escapeMarkup(message)}</Say></Response>`;

/** The note kept with a call: what happened, then the language and the words. */
export const callNotes = (what: string, message: string, language: CallLanguage) =>
  `${what.replace(/\s+/g, " ")}\nMessage, ${CALL_LANGUAGES[language]}: ${message}`;

/** Reads the language and words back out of a note written by callNotes. */
export function readCallNotes(notes: string | null): { message: string; language: CallLanguage } | null {
  const script = notes?.slice(notes.indexOf("\n") + 1) ?? "";
  for (const language of Object.keys(CALL_LANGUAGES) as CallLanguage[]) {
    const start = `Message, ${CALL_LANGUAGES[language]}: `;
    if (script.startsWith(start)) return { message: script.slice(start.length), language };
  }
  return null;
}
