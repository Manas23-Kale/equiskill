import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Notice } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";
import { getJobAlerts } from "@/lib/matching";

/** Shows unread job alerts at the top of every candidate page. */
export default function CandidateLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <UnreadAlerts />
      </Suspense>
      {children}
    </>
  );
}

async function UnreadAlerts() {
  const session = await getSession();
  if (session?.role !== "candidate") return null;
  const { data } = await loadOrSetup(() => getJobAlerts(session.profile_id));
  const unread = data?.filter((alert) => !alert.read_at).length;
  if (!unread) return null;
  return (
    <div className="mb-4" role="status">
      <Notice tone="good" title={`New job alerts: ${unread}`}>
        <p><Link href="/candidate/matches" className="link">See jobs that suit you</Link></p>
      </Notice>
    </div>
  );
}
