"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "Home"],
  ["/jobs", "Jobs"],
  ["/candidate", "Candidate"],
  ["/employer", "Employer"],
  ["/admin", "Reviewer"],
];

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="border-t border-on-navy/40">
      <ul className="mx-auto flex max-w-7xl flex-wrap px-2 sm:px-4">
        {LINKS.map(([href, label]) => {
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
