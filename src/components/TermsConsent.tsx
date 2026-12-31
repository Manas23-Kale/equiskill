"use client";

import Link from "next/link";
import { T } from "@/i18n/LocaleContext";

/** The sentence beside the consent box on the login and registration forms. */
export function TermsConsent({ demo }: { demo: boolean }) {
  return (
    <T
      k={demo ? "consentDemo" : "consent"}
      values={{
        terms: <Link href="/policies#terms" target="_blank" className="link"><T k="consent.terms" /></Link>,
        privacy: <Link href="/policies#privacy" target="_blank" className="link"><T k="consent.privacy" /></Link>,
      }}
    />
  );
}
