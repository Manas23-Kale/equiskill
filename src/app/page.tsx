import { Briefcase, Building2, ClipboardCheck, GraduationCap } from "lucide-react";
import Link from "next/link";
import { Section, TableScroll } from "@/components/ui";

const PORTALS = [
  {
    href: "/candidate",
    icon: GraduationCap,
    title: "Candidate portal",
    text: "View your training record, employment outcome, follow-up status and matching jobs.",
  },
  {
    href: "/employer",
    icon: Building2,
    title: "Employer portal",
    text: "View your company details, job listings and total hires from skill training.",
  },
  {
    href: "/admin",
    icon: ClipboardCheck,
    title: "Reviewer portal",
    text: "Review outcomes by state and sector, and follow up with candidates by phone.",
  },
];

const FOLLOW_UPS = [
  ["3 months", "Did the candidate start work, and are they still in it?", "Early placement"],
  ["6 months", "Is the work continuing, and has the pay changed?", "Job stability"],
  ["12 months", "Is the candidate still in work after a year?", "Long-term outcome"],
];

export default function HomePage() {
  return (
    <>
      <h1 className="text-2xl font-bold">Skill training outcomes, tracked beyond the certificate</h1>
      <p className="mt-2 max-w-3xl">
        EquiSkill records what happens after skill training: who found work, in which sector, at what pay, and whether
        they stayed. Candidates, employers and reviewers each see the part of the record that concerns them.
      </p>

      <Section title="Portals">
        <ul className="grid gap-4 md:grid-cols-3">
          {PORTALS.map(({ href, icon: Icon, title, text }) => (
            <li key={href} className="flex flex-col border border-line p-4">
              <h3 className="flex items-center gap-2 font-bold">
                <Icon aria-hidden="true" className="size-5 text-link" />
                {title}
              </h3>
              <p className="mt-2 mb-4 flex-1 text-sm">{text}</p>
              <Link href={href} className="btn self-start">Open {title.toLowerCase()}</Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Open jobs">
        <p className="mb-3">Search open jobs from verified companies by state and sector. No login is needed.</p>
        <Link href="/jobs" className="btn-outline">
          <Briefcase aria-hidden="true" className="size-4" />
          View open jobs
        </Link>
      </Section>

      <Section title="Follow-up at 3, 6 and 12 months">
        <TableScroll label="Follow-up schedule">
          <table className="data-table">
            <caption>What each follow-up checks, counted in months in work</caption>
            <thead>
              <tr>
                <th scope="col">Milestone</th>
                <th scope="col">Question</th>
                <th scope="col">What it shows</th>
              </tr>
            </thead>
            <tbody>
              {FOLLOW_UPS.map(([milestone, question, shows]) => (
                <tr key={milestone}>
                  <th scope="row">{milestone}</th>
                  <td>{question}</td>
                  <td>{shows}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </Section>
    </>
  );
}
