import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Marks all of the logged-in candidate's job alerts as read. */
export async function POST() {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();

  try {
    const { error } = await supabaseAdmin
      .from("job_alerts")
      .update({ read_at: new Date().toISOString() })
      .eq("profile_id", session?.profile_id)
      .is("read_at", null);
    assertOk(error, "read alerts");
    return Response.json({ success: true });
  } catch (error) {
    return errorResponse("candidate/alerts", error);
  }
}
