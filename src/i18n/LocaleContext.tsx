"use client";

import { createContext, Fragment, useContext, useSyncExternalStore, type ReactNode } from "react";
import { en, type Dictionary, type TKey } from "./en";
import { hi } from "./hi";
import { LOCALE_STORAGE_KEY, toLocale, type Locale } from "./locales";
import { mr } from "./mr";
import { translateOption } from "./options";

const DICTIONARIES: Record<Locale, Dictionary> = { en, hi, mr };

// <html lang> holds the choice. The script in <head> fills it from storage before the page is drawn.
const listeners = new Set<() => void>();
const currentLocale = () => toLocale(document.documentElement.lang);
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setLocale(locale: Locale) {
  document.documentElement.lang = locale;
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Storage can be blocked; the language still applies to this page.
  }
  listeners.forEach((listener) => listener());
}

const FixedLocale = createContext<Locale | null>(null);

/** Holds everything inside to one language, whatever the visitor has chosen. */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <FixedLocale value={locale}>{children}</FixedLocale>;
}

/** The server always sends English, so the first render in the browser matches it and then switches. */
export function useLocale() {
  const chosen = useSyncExternalStore<Locale>(subscribe, currentLocale, () => "en");
  const locale = useContext(FixedLocale) ?? chosen;
  return {
    locale,
    t: (key: TKey, values: Record<string, string | number> = {}) =>
      DICTIONARIES[locale][key].replace(/\{(\w+)\}/g, (whole, name) => String(values[name] ?? whole)),
    /** For words that come from lists, such as a state or a sector. */
    option: (label: string) => translateOption(label, locale),
  };
}

/** One piece of text in the visitor's language. Works inside server components, and its values may be elements. */
export function T({ k, values = {} }: { k: TKey; values?: Record<string, ReactNode> }) {
  const { t } = useLocale();
  // Splitting on a group keeps the names, so every second part is one.
  return t(k).split(/\{(\w+)\}/).map((part, index) => <Fragment key={index}>{index % 2 ? values[part] : part}</Fragment>);
}

/** Inside EnglishOnly, for a part that is translated after all. */
export function VisitorLanguage({ children }: { children: ReactNode }) {
  const chosen = useSyncExternalStore<Locale>(subscribe, currentLocale, () => "en");
  return (
    <FixedLocale value={null}>
      <div lang={chosen}>{children}</div>
    </FixedLocale>
  );
}

/** For pages that are not translated yet: says so, and marks them as English for screen readers. */
export function EnglishOnly({ notice = "englishOnly", children }: { notice?: TKey; children: ReactNode }) {
  const { locale, t } = useLocale();
  return (
    <>
      {locale !== "en" && <p className="mb-4 border-l-2 border-accent pl-3 text-sm">{t(notice)}</p>}
      <LocaleProvider locale="en">
        <div lang="en">{children}</div>
      </LocaleProvider>
    </>
  );
}
