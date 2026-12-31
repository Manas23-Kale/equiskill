import type { Metadata } from "next";
import { PageHeading, Section } from "@/components/ui";

export const metadata: Metadata = { title: "Contact / Support" };

const SUPPORT_EMAIL = "noreply.equiskill@gmail.com";

export default function ContactPage() {
  return (
    <>
      <PageHeading title="Contact / Support">Questions about EquiSkill, or something not working? Write to us by email.</PageHeading>
      <Section title="Support email">
        <p>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="link font-mono font-semibold break-all">{SUPPORT_EMAIL}</a>
        </p>
        <p className="mt-2 max-w-3xl">
          This inbox is for questions about the platform and help with the demonstration. EquiSkill is a student project, so it cannot
          answer questions about Skill India Digital Hub accounts or government schemes.
        </p>
      </Section>
      <Section title="How to reach us">
        <ol className="max-w-3xl list-decimal space-y-3 pl-8 marker:font-mono marker:font-semibold">
          <li className="pl-2">
            Email your question with your name, your role (Learner, Employer or Reviewer) and your registered ID if you have one, such as{" "}
            <span className="font-mono">REG-...</span> or <span className="font-mono">SIDH-...</span>
          </li>
          <li className="pl-2">Describe the issue briefly. If it is a technical problem, attach a screenshot.</li>
          <li className="pl-2">
            Expect a reply within <strong><span className="font-mono tabular-nums">5</span> to <span className="font-mono tabular-nums">7</span> business days</strong>.
          </li>
        </ol>
        <p className="mt-4 max-w-3xl border-l-2 border-accent pl-3 text-sm">
          Never send your PIN or an OTP, and keep them out of screenshots. We will not ask for them.
        </p>
      </Section>
    </>
  );
}
