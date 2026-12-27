import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { isUuid } from "@/lib/input";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStages } from "@/lib/verification";

/** Marks { type: "account" | "outcome", id } as verified by the reviewer. */
export async function POST(request: Request) {
  const denied = await denyUnlessRole("admin");
  if (denied) return denied;
  const session = await getSession();

  const body = await request.json().catch(() => null);
  if (!isUuid(body?.id) || (body.type !== "account" && body.type !== "outcome")) {
    return Response.json({ error: "Choose a record to verify." }, { status: 400 });
  }

  try {
    if (body.type === "account") {
      const { data, error } = await supabaseAdmin
        .from("profiles")
        .update({ verification_status: "verified" })
        .eq("id", body.id)
        .eq("registration_source", "self_registered")
        .select("role, company_id")
        .maybeSingle();
      assertOk(error, "verify account");
      if (!data) return Response.json({ error: "This registration was not found." }, { status: 404 });
      if (data.role === "employer" && data.company_id) {
        const company = await supabaseAdmin.from("companies").update({ verified: true }).eq("id", data.company_id);
        assertOk(company.error, "verify company");
      }
      return Response.json({ success: true });
    }

    // A reviewer confirms evidence, so there must be some.
    const stage = (await getStages([body.id])).get(body.id);
    if (stage === "Self-Reported") {
      return Response.json({ error: "This record has no proof or employer confirmation to verify." }, { status: 409 });
    }
    const { error } = await supabaseAdmin.from("outcome_verifications").upsert({
      candidate_outcome_id: body.id,
      verified_at: new Date().toISOString(),
      verified_by: session?.profile_id,
    });
    assertOk(error, "verify outcome");
    return Response.json({ success: true });
  } catch (error) {
    return errorResponse("admin/verifications", error);
  }
}
