import type { Metadata } from "next";
import { TeamCredits } from "@/components/TeamCredits";
import { PageHeading, Section } from "@/components/ui";
import { demoIsOn } from "@/lib/demo";

export const metadata: Metadata = { title: "About and Team" };

export default function AboutPage() {
  return (
    <>
      <PageHeading title="About and Team">
        EquiSkill is a {demoIsOn() ? "demonstration" : "student"} project that follows employment outcomes after skill training.
      </PageHeading>
      <Section title="Mentor and Team">
        <TeamCredits />
      </Section>
    </>
  );
}
