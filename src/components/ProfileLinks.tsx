"use client";

import { Globe, GraduationCap } from "lucide-react";
import type { ReactNode } from "react";
import type { TKey } from "@/i18n/en";
import { useLocale } from "@/i18n/LocaleContext";
import type { ProfileUrls } from "@/lib/team";

// lucide-react no longer includes company logos, so these two are drawn here in the same line style.
function LogoIcon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-5">
      {children}
    </svg>
  );
}

const LINKS: { key: keyof ProfileUrls; labelKey: TKey; icon: ReactNode }[] = [
  { key: "portfolioUrl", labelKey: "team.portfolio", icon: <Globe aria-hidden="true" className="size-5" /> },
  {
    key: "githubUrl",
    labelKey: "team.github",
    icon: (
      <LogoIcon>
        <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
        <path d="M9 18c-4.51 2-5-2-7-2" />
      </LogoIcon>
    ),
  },
  {
    key: "linkedinUrl",
    labelKey: "team.linkedin",
    icon: (
      <LogoIcon>
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect width="4" height="12" x="2" y="9" />
        <circle cx="4" cy="4" r="2" />
      </LogoIcon>
    ),
  },
  { key: "scholarUrl", labelKey: "team.scholar", icon: <GraduationCap aria-hidden="true" className="size-5" /> },
];

/** A row of icon links to someone's own pages. Only the addresses that are filled in are shown. */
export function ProfileLinks({ name, urls }: { name: string; urls: ProfileUrls }) {
  const { t } = useLocale();
  const shown = LINKS.filter(({ key }) => urls[key]);
  if (shown.length === 0) return null;
  return (
    <div className="mt-auto flex flex-wrap gap-2 pt-4">
      {shown.map(({ key, labelKey, icon }) => (
        <a
          key={key}
          href={urls[key]}
          target="_blank"
          rel="noopener noreferrer"
          title={t(labelKey)}
          aria-label={t("team.linkOf", { site: t(labelKey), name })}
          className="flex size-10 items-center justify-center rounded-full border border-hairline text-link hover:border-link hover:bg-link hover:text-page motion-safe:transition motion-safe:duration-150 motion-safe:hover:scale-110 pointer-coarse:size-11"
        >
          {icon}
        </a>
      ))}
    </div>
  );
}
