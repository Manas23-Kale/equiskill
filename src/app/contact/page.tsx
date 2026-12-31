import type { Metadata } from "next";
import { PageHeading, Section } from "@/components/ui";
import { T } from "@/i18n/LocaleContext";

export const metadata: Metadata = { title: "Contact / Support" };

const SUPPORT_EMAIL = "noreply.equiskill@gmail.com";
const days = (count: number) => <span className="font-mono tabular-nums">{count}</span>;

export default function ContactPage() {
  return (
    <>
      <PageHeading title={<T k="nav.contact" />}><T k="contact.lead" /></PageHeading>
      <Section title={<T k="contact.email" />}>
        <p>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="link font-mono font-semibold break-all">{SUPPORT_EMAIL}</a>
        </p>
        <p className="mt-2 max-w-3xl"><T k="contact.inbox" /></p>
      </Section>
      <Section title={<T k="contact.how" />}>
        <ol className="max-w-3xl list-decimal space-y-3 pl-8 marker:font-mono marker:font-semibold">
          <li className="pl-2">
            <T k="contact.step1" values={{ reg: <span className="font-mono">REG-...</span>, sidh: <span className="font-mono">SIDH-...</span> }} />
          </li>
          <li className="pl-2"><T k="contact.step2" /></li>
          <li className="pl-2"><T k="contact.step3" values={{ time: <strong><T k="contact.days" values={{ from: days(5), to: days(7) }} /></strong> }} /></li>
        </ol>
        <p className="mt-4 max-w-3xl border-l-2 border-accent pl-3 text-sm"><T k="contact.never" /></p>
      </Section>
    </>
  );
}
