import type { Metadata } from "next";
import { TeamCredits } from "@/components/TeamCredits";
import { PageHeading, Section } from "@/components/ui";
import { T } from "@/i18n/LocaleContext";

export const metadata: Metadata = { title: "About and Team" };

export default function AboutPage() {
  return (
    <>
      <PageHeading title={<T k="nav.about" />}><T k="about.lead" /></PageHeading>
      <Section title={<T k="team.title" />}>
        <TeamCredits />
      </Section>
    </>
  );
}
