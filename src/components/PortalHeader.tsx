"use client";

import Link from "next/link";
import { PageHeading } from "@/components/ui";
import type { TKey } from "@/i18n/en";
import { useLocale, VisitorLanguage } from "@/i18n/LocaleContext";

const PORTALS = {
  candidate: {
    name: "nav.candidate",
    pages: [
      ["/candidate", "cp.record", "cp.record.lead"],
      ["/candidate/jobs", "cp.jobs", "cp.jobs.lead"],
      ["/candidate/matches", "cp.matches", "cp.matches.lead"],
      ["/candidate/applications", "cp.applications", "cp.applications.lead"],
      ["/candidate/profile", "cp.profile", "cp.profile.lead"],
      ["/candidate/skills", "cp.skills", "cp.skills.lead"],
    ],
  },
  employer: {
    name: "nav.employer",
    pages: [
      ["/employer", "ep.company", "ep.company.lead"],
      ["/employer/applicants", "ep.applicants", "ep.applicants.lead"],
      ["/employer/candidates", "ep.candidates", "ep.candidates.lead"],
      ["/employer/courses", "ep.courses", "ep.courses.lead"],
      ["/employer/insights", "ep.insights", "ep.insights.lead"],
      ["/employer/verification", "ep.verification", "ep.verification.lead"],
    ],
  },
  admin: {
    name: "nav.admin",
    pages: [
      ["/admin", "rp.monitoring", "rp.monitoring.lead"],
      ["/admin/analytics", "rp.analytics", "rp.analytics.lead"],
      ["/admin/verification", "rp.verification", "rp.verification.lead"],
      ["/admin/operations", "rp.calls", "rp.calls.lead"],
      ["/admin/announcements", "ann.title", "rp.announcements.lead"],
    ],
  },
} satisfies Record<string, { name: TKey; pages: [href: string, label: TKey, lead: TKey][] }>;

/** The title and menu at the top of a portal page. They follow the visitor's language, though the page below is in English. */
export function PortalHeader({ portal, current }: { portal: keyof typeof PORTALS; current: string }) {
  return (
    <VisitorLanguage>
      <Header portal={portal} current={current} />
    </VisitorLanguage>
  );
}

function Header({ portal, current }: { portal: keyof typeof PORTALS; current: string }) {
  const { t } = useLocale();
  const { name, pages } = PORTALS[portal];
  const [first] = pages;
  const [href, label, lead] = pages.find(([page]) => page === current) ?? first;
  const isHome = href === first[0];
  return (
    <>
      {/* The first page is named after the portal. The others show the portal's name above their own. */}
      <PageHeading title={t(isHome ? name : label)} eyebrow={isHome ? undefined : t(name)}>{t(lead)}</PageHeading>
      <nav aria-label={t("portal.sections")} className="mb-5 border-b-2 border-link">
        <ul className="flex flex-wrap gap-1">
          {pages.map(([page, text]) => (
            <li key={page}>
              <Link
                href={page}
                aria-current={page === href ? "page" : undefined}
                className={`flex min-h-10 items-center rounded-t-lg border border-b-0 px-3 py-2 text-sm font-semibold pointer-coarse:min-h-11 motion-safe:transition-colors motion-safe:duration-200 sm:px-4 ${
                  page === href ? "border-link bg-navy text-on-navy forced-colors:underline" : "border-hairline text-link hover:border-link hover:bg-ticker"
                }`}
              >
                {t(text)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
