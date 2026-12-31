import { connection } from "next/server";
import { supabaseClient } from "@/lib/supabaseClient";

export interface Announcement {
  id: string;
  message: string;
  created_at: string;
}

/** What visitors should see now, or null if it cannot be read. Call inside <Suspense>; it reads fresh data on every request. */
export async function currentAnnouncements(): Promise<Announcement[] | null> {
  await connection();
  // Publishing leaves older announcements active, so a higher limit would bring back ones a reviewer has replaced.
  const { data, error } = await supabaseClient
    .from("announcements")
    .select("id, message, created_at")
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) console.warn("[announcements]", error.message);
  return error ? null : data;
}

export const NO_ANNOUNCEMENTS = "There are no announcements at present.";
export const ANNOUNCEMENTS_UNAVAILABLE = "Announcements are not available at present.";
