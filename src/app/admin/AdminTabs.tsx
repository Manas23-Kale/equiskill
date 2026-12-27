import Link from "next/link";

const TABS = [
  { id: "outcomes", href: "/admin", label: "Outcomes and calls" },
  { id: "announcements", href: "/admin/announcements", label: "Announcements" },
];

export function AdminTabs({ current }: { current: "outcomes" | "announcements" }) {
  return (
    <nav aria-label="Reviewer sections" className="mb-5 border-b-2 border-link">
      <ul className="flex flex-wrap gap-1">
        {TABS.map(({ id, href, label }) => (
          <li key={id}>
            <Link
              href={href}
              aria-current={id === current ? "page" : undefined}
              className={`block border border-b-0 border-link px-4 py-2 text-sm font-semibold hover:underline ${
                id === current ? "bg-navy text-on-navy underline" : "text-link"
              }`}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
