import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { isUuid } from "@/lib/input";
import { removeUpload } from "@/lib/proofStorage";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Deletes one of the candidate's own certificates, and its file. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();
  const { id } = await params;
  if (!isUuid(id)) return Response.json({ error: "This certificate was not found." }, { status: 404 });

  try {
    const { data, error } = await supabaseAdmin
      .from("candidate_certificates")
      .delete()
      .eq("id", id)
      .eq("profile_id", session?.profile_id)
      .select("storage_path")
      .maybeSingle();
    assertOk(error, "delete certificate");
    if (!data) return Response.json({ error: "This certificate was not found." }, { status: 404 });
    await removeUpload(data.storage_path);
    return Response.json({ success: true });
  } catch (error) {
    return errorResponse("candidate/certificates", error);
  }
}
