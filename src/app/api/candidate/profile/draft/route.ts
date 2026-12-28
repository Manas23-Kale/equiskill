import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { cleanProfileDetails } from "@/lib/profileInput";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Keeps details read from a resume until the candidate confirms or discards them. Employers never see a draft. */
export async function PUT(request: Request) {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const details = cleanProfileDetails(await request.json().catch(() => null));
  if ("problem" in details) return Response.json({ error: details.problem }, { status: 400 });
  return saveDraft(details);
}

export async function DELETE() {
  return (await denyUnlessRole("candidate")) ?? saveDraft(null);
}

async function saveDraft(draft: object | null): Promise<Response> {
  const session = await getSession();
  try {
    const { error } = await supabaseAdmin
      .from("candidate_profiles")
      .upsert({ profile_id: session?.profile_id, resume_draft: draft }, { onConflict: "profile_id" });
    assertOk(error, "resume draft");
    return Response.json({ success: true });
  } catch (error) {
    return errorResponse("candidate/profile/draft", error);
  }
}
