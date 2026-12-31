"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { TKey } from "@/i18n/en";
import { useLocale } from "@/i18n/LocaleContext";

const LINKS: [href: string, label: TKey][] = [
  ["/", "nav.home"],
  ["/jobs", "nav.jobs"],
  ["/about", "nav.about"],
  ["/contact", "nav.contact"],
];

/** People see a link to their own portal only, once logged in. */
export function NavLinks({ portal }: { portal?: [href: string, label: TKey] }) {
  const pathname = usePathname();
  const { t } = useLocale();
  return (
    <nav aria-label={t("nav.main")} className="border-t border-on-navy/40">
      <ul className="mx-auto grid max-w-7xl grid-cols-2 px-safe sm:flex sm:flex-wrap">
        {[...LINKS, ...(portal ? [portal] : [])].map(([href, label]) => {
          const current = pathname === href || pathname.startsWith(`${href}/`);
          return (
            // Two by two on phones. A fifth link, to the portal, gets a row of its own.
            <li key={href} className="max-sm:last:odd:col-span-2">
              <Link
                href={href}
                aria-current={pathname === href ? "page" : current ? "true" : undefined}
                className={`relative block px-2.5 pt-2 pb-3 pointer-coarse:pt-2.5 max-sm:px-1 max-sm:text-center text-sm font-semibold transition-colors duration-200 after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:bg-nav-line after:transition-transform after:duration-300 after:ease-out hover:bg-on-navy/10 motion-reduce:transition-none motion-reduce:after:transition-none sm:px-4 ${
                  // Windows contrast themes hide the bar, so the current page is underlined there.
                  current ? "after:scale-x-100 forced-colors:underline" : "after:scale-x-0 hover:after:scale-x-100"
                }`}
              >
                {t(label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
