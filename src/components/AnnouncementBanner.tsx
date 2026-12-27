import { connection } from "next/server";
import { DismissibleNotice } from "@/components/DismissibleNotice";
import { supabaseClient } from "@/lib/supabaseClient";

/** Shows the newest active announcement. Render inside <Suspense>; it reads fresh data on every request. */
export async function AnnouncementBanner() {
  await connection();
  const { data, error } = await supabaseClient
    .from("announcements")
    .select("id, message")
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  // An announcement is optional, so a failure (or a table not created yet) must not break the page.
  if (error) console.warn("[announcements]", error.message);
  return data && <DismissibleNotice id={data.id} message={data.message} />;
}
