import type { Metadata } from "next";
import { TeamCredits } from "@/components/TeamCredits";
import { PageHeading, Section, TableScroll } from "@/components/ui";
import { demoIsOn } from "@/lib/demo";

export const metadata: Metadata = { title: "About and team" };

const FOLLOW_UPS = [
  ["3 months", "Did the candidate start work, and are they still in it?", "Early placement"],
  ["6 months", "Is the work continuing, and has the pay changed?", "Job stability"],
  ["12 months", "Is the candidate still in work after a year?", "Long-term outcome"],
];

export default function AboutPage() {
  return (
    <>
      <PageHeading title="About and team">
        EquiSkill is a {demoIsOn() ? "demonstration" : "student"} project that follows employment outcomes after skill training.
      </PageHeading>
      <Section title="Team and mentor">
        <TeamCredits />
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
