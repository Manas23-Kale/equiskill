import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { isUuid } from "@/lib/input";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Records that the logged-in candidate opened a course link. Repeats on one day count once. */
export async function POST(_request: Request, { params }: RouteContext<"/api/courses/[id]/open">) {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();
  const { id } = await params;
  if (!isUuid(id)) return Response.json({ error: "Course not found." }, { status: 404 });
  try {
    const { error } = await supabaseAdmin.rpc("record_course_open", { p_course_id: id, p_profile_id: session?.profile_id });
    assertOk(error, "course open");
    return Response.json({ success: true });
  } catch (error) {
    return errorResponse("courses/open", error);
  }
}
