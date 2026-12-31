import type { Metadata } from "next";
import { PageHeading, Section } from "@/components/ui";
import { demoIsOn } from "@/lib/demo";

export const metadata: Metadata = { title: "Policies" };

export default function PoliciesPage() {
  const demo = demoIsOn();
  const contact = process.env.PRIVACY_CONTACT_EMAIL?.trim();
  return (
    <div className="max-w-3xl">
      <PageHeading title="Policies">These notes describe {demo ? "the demonstration" : "the site"} as it is built today.</PageHeading>
      <div id="terms">
        <Section title="Terms of use">
          <p>
            EquiSkill is a {demo ? "demonstration" : "student"} project. It is not run by, or connected to, any government body.{" "}
            {demo
              ? "The people, companies, training centres and figures shown are sample data and must not be used for any decision."
              : "Records can be self-reported. Check the verification stage before relying on them. Records with DEMO- IDs are sample data."}
          </p>
        </Section>
      </div>
      <div id="privacy">
        <Section title="Privacy">
          <ul className="list-disc space-y-1 pl-5">
            <li>One essential cookie keeps you logged in for up to 8 hours. There are no advertising or tracking cookies.</li>
            <li>Your text size, contrast and language are remembered only in your browser.</li>
            <li>Setu, the guide in the corner, works inside your browser with fixed answers. What you type there is not sent or saved.</li>
            <li>Your agreement to these terms is recorded when you register. At login it is only checked on the page.</li>
            <li>OTPs and the welcome message sent by email go through our email provider (Gmail), which receives your email address.</li>
            <li>Login codes sent by SMS and follow-up calls go through Twilio, which receives the mobile number.</li>
            <li>To stop misuse, a scrambled form of your network address is kept for up to about two days.</li>
            <li>Follow-up calls are logged with the number called, the time, the message and the result.</li>
            <li>An employer sees the names and outcomes of people recorded as its own hires, without contact details.</li>
            <li>
              Verified employers can find a candidate only if that candidate turns this on. Email and phone are shared only
              if the candidate turns that on too. Both can be turned off at any time, and each change is recorded.
            </li>
            <li>
              Your login PIN is stored only in a scrambled form that we cannot read. Never use a bank PIN here.
            </li>
            <li>
              A resume is read in your browser and the file is not sent to us. The details found are kept as a draft that only you can
              see. They stay until you save, replace or discard them.
            </li>
            <li>
              When you apply for a job, that employer sees your name, location, skills, summary, message, and match and readiness scores. Your email and phone are
              included only if you tick the box. Withdrawing hides the application from the employer and erases the message.
            </li>
            <li>Certificates are visible to you only. If you agree, employers you apply to see their names and issuers, never the files.</li>
            <li>When you attach proof, its name and type are saved. The file is saved only if the page says so. You and the reviewers can open it. Employers cannot.</li>
            <li>
              Match and readiness scores are worked out by fixed rules from what you entered. The rules are shown wherever a score is. If you
              turn on job alerts, they are used to tell you about new jobs in your portal.
            </li>
            <li>A company&apos;s registration number and legal documents can be seen only by that company and the reviewers.</li>
            <li>
              Courses open on the employer&apos;s own website, which has its own privacy rules. When a logged-in candidate opens one, the
              course and the day are saved, to count interest. Employers are not told who opened it.
            </li>
            <li>
              Reviewers&apos; reports use totals from everyone&apos;s records, without names or contact details. Figures about fewer than 5 people
              are hidden.
            </li>
            <li>
              Reviewers can update your training status, work, pay and months in work. A verified employer can update these, except training
              status, for its own hires and for people it selected for a job. Each change is kept with who made it, when, and the values before and after.
            </li>
            {demo && <li>Please do not enter real personal documents or details.</li>}
          </ul>
          <h3 className="mt-4 mb-1 font-bold">Privacy contact</h3>
          {contact ? (
            <p>
              To see, correct or delete your data, or to complain, write to <a href={`mailto:${contact}`} className="link break-all">{contact}</a>.
              Give your login ID, but never your PIN or an OTP.
            </p>
          ) : (
            <p>No privacy contact has been set yet. One will be shown here before this site holds real people&apos;s records.</p>
          )}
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
