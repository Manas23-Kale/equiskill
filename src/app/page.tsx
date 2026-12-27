import Link from "next/link";
import { Suspense } from "react";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { PortalTag, Section, TableScroll } from "@/components/ui";

const PORTALS = [
  {
    href: "/candidate",
    number: "01",
    title: "Candidate portal",
    text: "View your training record, employment outcome, follow-up status and matching jobs.",
  },
  {
    href: "/employer",
    number: "02",
    title: "Employer portal",
    text: "Post jobs and skilling programs, view your hires, and find candidates who agreed to be found.",
  },
  {
    href: "/admin",
    number: "03",
    title: "Reviewer portal",
    text: "Monitor outcomes by state and sector, check records, and follow up with candidates by phone.",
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
      <Suspense fallback={null}>
        <AnnouncementBanner />
      </Suspense>
      <h1 className="text-2xl font-bold">Skill training outcomes, tracked beyond the certificate</h1>
      <p className="mt-2 max-w-3xl">
        EquiSkill records what happens after skill training: who found work, in which sector, at what pay, and whether
        they stayed. Candidates, employers and reviewers each see the part of the record that concerns them.
      </p>

      <Section title="Portals">
        <ul className="grid gap-4 md:grid-cols-3">
          {PORTALS.map(({ href, number, title, text }) => (
            <li key={href} className="flex flex-col border border-line p-4">
              <p><PortalTag number={number} /></p>
              <h3 className="mt-2 font-bold">{title}</h3>
              <p className="mt-2 mb-4 flex-1 text-sm">{text}</p>
              <Link href={href} className="btn self-start">Open {title.toLowerCase()}</Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Open jobs">
        <p className="mb-3">Search open jobs from verified companies by state and sector. No login is needed.</p>
        <Link href="/jobs" className="btn-outline">View open jobs</Link>
      </Section>

      <Section title="No SIDH ID?">
        <p className="mb-3">Candidates and employers can register with a mobile number. New accounts stay marked as unverified until a reviewer checks them.</p>
        <Link href="/register" className="btn-outline">Register</Link>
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
