export const LOCALES = ["en", "hi", "mr"] as const;
export type Locale = (typeof LOCALES)[number];

/** Any value from outside, such as a request: one of the three languages, or English. */
export const toLocale = (value: unknown): Locale => LOCALES.find((locale) => locale === value) ?? "en";

export const LOCALE_STORAGE_KEY = "equiskill-locale";
