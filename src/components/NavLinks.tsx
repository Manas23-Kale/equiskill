"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS: [href: string, label: string][] = [
  ["/", "Home"],
  ["/jobs", "Jobs"],
  ["/about", "About and Team"],
  ["/contact", "Contact / Support"],
];

/** People see a link to their own portal only, once logged in. */
export function NavLinks({ portal }: { portal?: [href: string, label: string] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="border-t border-on-navy/40">
      <ul className="mx-auto flex max-w-7xl flex-wrap px-2 sm:px-4">
        {[...LINKS, ...(portal ? [portal] : [])].map(([href, label]) => {
          const current = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={pathname === href ? "page" : current ? "true" : undefined}
                className={`relative block px-2.5 pt-2 pb-3 text-sm font-semibold transition-colors duration-200 after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:bg-on-navy after:transition-transform after:duration-300 after:ease-out hover:bg-on-navy/10 motion-reduce:transition-none motion-reduce:after:transition-none sm:px-4 ${
                  // Windows contrast themes hide the bar, so the current page is underlined there.
                  current ? "after:scale-x-100 forced-colors:underline" : "after:scale-x-0 hover:after:scale-x-100"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
