import type { Metadata } from "next";
import { PageHeading, Section } from "@/components/ui";

export const metadata: Metadata = { title: "Policies" };

export default function PoliciesPage() {
  return (
    <div className="max-w-3xl">
      <PageHeading title="Policies">These notes describe the demonstration as it is built today.</PageHeading>
      <div id="terms">
        <Section title="Terms of use">
          <p>
            EquiSkill is a demonstration project. It is not run by, or connected to, any government body. The people,
            companies, training centres and figures shown are sample data and must not be used for any decision.
          </p>
        </Section>
      </div>
      <div id="privacy">
        <Section title="Privacy">
          <ul className="list-disc space-y-1 pl-5">
            <li>One essential cookie keeps you logged in for up to 8 hours. There are no advertising or tracking cookies.</li>
            <li>Your text size, contrast and closed announcements are remembered only in your browser.</li>
            <li>At login, your agreement to these terms is checked on the page but not recorded.</li>
            <li>Follow-up calls are logged with the number called, the time and the result.</li>
            <li>Employers see totals only, never candidate contact details.</li>
            <li>Please do not enter real personal documents or details.</li>
          </ul>
        </Section>
      </div>
      <div id="accessibility">
        <Section title="Accessibility">
          <p>
            The site is designed towards WCAG 2.1 level AA. You can change the text size and turn on high contrast at the
            top of every page, and use every feature with a keyboard. Wide tables scroll sideways: move to the table with
            the Tab key, then use the arrow keys. The site has not had an independent accessibility audit.
          </p>
        </Section>
      </div>
    </div>
  );
}
