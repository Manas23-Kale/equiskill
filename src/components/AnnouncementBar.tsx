import { connection } from "next/server";
import { Megaphone } from "lucide-react";
import { Notice } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { supabaseClient } from "@/lib/supabaseClient";

/** The newest active announcement, always on view. Render inside <Suspense>; it reads fresh data on every request. */
export async function AnnouncementBar() {
  await connection();
  const { data, error } = await supabaseClient
    .from("announcements")
    .select("message, created_at")
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.warn("[announcements]", error.message);
    return <Notice title="Announcements are not available at present." />;
  }
  if (!data) return <Notice title="There are no announcements at present." />;

  return (
    <div className="flex items-start gap-3 border-2 border-l-8 border-accent bg-panel p-3 sm:p-4">
      <Megaphone aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold break-words">{data.message}</p>
        <p className="mt-1 text-xs text-muted">Published on {formatDate(data.created_at)}</p>
      </div>
    </div>
  );
}
