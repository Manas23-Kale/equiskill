import Link from "next/link";

const SECTIONS = {
  candidate: [
    ["/candidate", "My record"],
    ["/candidate/jobs", "Find jobs"],
    ["/candidate/matches", "Job alerts and matches"],
    ["/candidate/applications", "My applications"],
    ["/candidate/profile", "Skills and certificates"],
    ["/candidate/skills", "Skill gaps and courses"],
  ],
  employer: [
    ["/employer", "Company and hires"],
    ["/employer/applicants", "Applicants"],
    ["/employer/candidates", "Find candidates"],
    ["/employer/courses", "Courses"],
    ["/employer/insights", "Reports and skill insights"],
    ["/employer/verification", "Company verification"],
  ],
  admin: [
    ["/admin", "Monitoring"],
    ["/admin/analytics", "Analytics and reports"],
    ["/admin/verification", "Verification"],
    ["/admin/operations", "Follow-up calls"],
    ["/admin/announcements", "Announcements"],
  ],
} satisfies Record<string, [href: string, label: string][]>;

export function SectionTabs({ portal, current }: { portal: keyof typeof SECTIONS; current: string }) {
  return (
    <nav aria-label="Portal sections" className="mb-5 border-b-2 border-link">
      <ul className="flex flex-wrap gap-1">
        {SECTIONS[portal].map(([href, label]) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={href === current ? "page" : undefined}
              className={`block border border-b-0 border-link px-3 py-2 text-sm font-semibold hover:underline sm:px-4 ${
                href === current ? "bg-navy text-on-navy underline" : "text-link"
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
