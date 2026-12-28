import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { isUuid } from "@/lib/input";
import { openUpload } from "@/lib/proofStorage";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Opens a certificate's file for the candidate who added it. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();
  const { id } = await params;
  if (!isUuid(id)) return openUpload(null);

  try {
    const { data, error } = await supabaseAdmin
      .from("candidate_certificates")
      .select("storage_path")
      .eq("id", id)
      .eq("profile_id", session?.profile_id)
      .maybeSingle();
    assertOk(error, "certificate");
    return await openUpload(data?.storage_path ?? null);
  } catch (error) {
    return errorResponse("candidate/certificates", error);
  }
}
