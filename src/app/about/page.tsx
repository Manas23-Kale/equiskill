import type { Metadata } from "next";
import { demoIsOn } from "@/lib/demo";
import { PageHeading, Section } from "@/components/ui";

export const metadata: Metadata = { title: "About and team" };

const TEAM = ["Manas Pandurang Kale", "Omkar Santosh Sathe", "Shahrukh Shahid Khan", "Dishon John Siddapur"];

export default function AboutPage() {
  return (
    <div className="max-w-3xl">
      <PageHeading title="About and team">
        EquiSkill is a {demoIsOn() ? "demonstration" : "student"} project that follows employment outcomes after skill training.
      </PageHeading>
      <Section title="Project team">
        <ul className="list-disc space-y-1 pl-5">
          {TEAM.map((name) => <li key={name}>{name}</li>)}
        </ul>
      </Section>
      <Section title="Project guide">
        <p>Dr. M. S. Chaudhari, SIT Lonavala (SPPU)</p>
      </Section>
    </div>
  );
}
