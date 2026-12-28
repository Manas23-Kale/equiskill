import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { isUuid } from "@/lib/input";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Withdraws one of the candidate's own applications. The employer then stops seeing it. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();
  const { id } = await params;

  try {
    const { data, error } = isUuid(id)
      ? await supabaseAdmin.rpc("withdraw_application", { p_id: id, p_profile_id: session?.profile_id })
      : { data: false, error: null };
    assertOk(error, "withdraw");
    if (!data) return Response.json({ error: "This application was not found." }, { status: 404 });
    return Response.json({ success: true });
  } catch (error) {
    return errorResponse("candidate/applications", error);
  }
}
