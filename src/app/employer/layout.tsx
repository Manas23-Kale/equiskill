import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Notice } from "@/components/ui";
import { countNewApplicants } from "@/lib/applications";
import { getSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";

/** Shows waiting applications at the top of every employer page. */
export default function EmployerLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <NewApplicants />
      </Suspense>
      {children}
    </>
  );
}

async function NewApplicants() {
  const session = await getSession();
  const companyId = session?.role === "employer" ? session.company_id : null;
  if (!companyId) return null;
  const { data: count } = await loadOrSetup(() => countNewApplicants(companyId));
  if (!count) return null;
  return (
    <div className="mb-4" role="status">
      <Notice tone="good" title={`New applications waiting: ${count}`}>
        <p><Link href="/employer/applicants?status=applied" className="link">Review new applicants</Link></p>
      </Notice>
    </div>
  );
}
