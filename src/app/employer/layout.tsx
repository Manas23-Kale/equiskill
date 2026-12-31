import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Notice } from "@/components/ui";
import { EnglishOnly } from "@/i18n/LocaleContext";
import { countNewApplicants } from "@/lib/applications";
import { getSession } from "@/lib/auth";
import { getCompanyFile } from "@/lib/company";
import { loadOrSetup } from "@/lib/database";

/** Shows the company's verification state and waiting applications at the top of every employer page. */
export default function EmployerLayout({ children }: { children: ReactNode }) {
  return (
    <EnglishOnly notice="portal.english">
      <Suspense fallback={null}>
        <EmployerNotices />
      </Suspense>
      {children}
    </EnglishOnly>
  );
}

async function EmployerNotices() {
  const session = await getSession();
  const companyId = session?.role === "employer" ? session.company_id : null;
  if (!companyId) return null;
  const [file, applicants] = await Promise.all([
    loadOrSetup(() => getCompanyFile(companyId)),
    loadOrSetup(() => countNewApplicants(companyId)),
  ]);
  const status = file.data?.status;
  return (
    <div className="space-y-3 not-empty:mb-4" role="status">
      {(status === "pending" || status === "rejected") && (
        <Notice tone="warn" title={status === "pending" ? "Pending verification" : "Your company was not approved"}>
          <p>
            {status === "pending"
              ? "You can publish jobs and courses once a reviewer approves your company. "
              : "Read the reviewer's reason, correct the details and send them again. "}
            <Link href="/employer/verification" className="link">Company verification</Link>
          </p>
        </Notice>
      )}
      {!!applicants.data && (
        <Notice tone="good" title={`New applications waiting: ${applicants.data}`}>
          <p><Link href="/employer/applicants?status=applied" className="link">Review new applicants</Link></p>
        </Notice>
      )}
    </div>
  );
}
