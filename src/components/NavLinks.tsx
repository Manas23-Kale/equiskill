"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS: [href: string, label: string][] = [
  ["/", "Home"],
  ["/jobs", "Jobs"],
  ["/about", "About and team"],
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
                className={`block border-b-4 px-2.5 py-2 text-sm font-semibold hover:underline sm:px-4 ${
                  current ? "border-on-navy" : "border-transparent"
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
