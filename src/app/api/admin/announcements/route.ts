import { denyUnlessRole, getSession } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_LENGTH = 300;
const COLUMNS = "id, message, active, created_at";

export async function GET() {
  const denied = await denyUnlessRole("admin");
  if (denied) return denied;

  const { data, error } = await supabaseAdmin
    .from("announcements")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) return databaseError(error);
  return Response.json({ announcements: data }, { headers: { "Cache-Control": "private, no-store" } });
}

/** Publishes { message }. The newest active announcement is the one shown. */
export async function POST(request: Request) {
  const denied = await denyUnlessRole("admin");
  if (denied) return denied;
  const session = await getSession();

  const body = await request.json().catch(() => null);
  const message = typeof body?.message === "string" ? body.message.trim().replace(/\s+/g, " ") : "";
  if (!message || message.length > MAX_LENGTH) {
    return Response.json({ error: `Enter a message of 1 to ${MAX_LENGTH} characters.` }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from("announcements")
    .insert({ message, created_by: session?.profile_id })
    .select(COLUMNS)
    .single();
  if (error) return databaseError(error);
  return Response.json({ announcement: data }, { status: 201 });
}

/** Stops showing every announcement. The records are kept. */
export async function DELETE() {
  const denied = await denyUnlessRole("admin");
  if (denied) return denied;

  const { error } = await supabaseAdmin.from("announcements").update({ active: false }).eq("active", true);
  if (error) return databaseError(error);
  return Response.json({ success: true });
}

function databaseError(error: { code: string; message: string }) {
  console.error("[admin/announcements]", error.message);
  // PGRST205 and 42P01 both mean the table does not exist.
  if (error.code === "PGRST205" || error.code === "42P01") {
    return Response.json(
      { error: "Announcements are not set up. Run supabase/phase4_announcements.sql in Supabase first." },
      { status: 503 },
    );
  }
  return Response.json({ error: "Could not update announcements. Please try again." }, { status: 500 });
}
