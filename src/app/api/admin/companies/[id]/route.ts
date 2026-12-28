import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { isDemoId } from "@/lib/demo";
import { cleanChoice, cleanText, isUuid } from "@/lib/input";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const PROBLEMS: Record<string, string> = {
  not_pending: "This company is no longer waiting for a decision.",
  changed: "The employer changed something after you opened this page. Refresh it and check again.",
  incomplete: "The company needs a registration number and at least one document before it can be approved.",
  not_allowed: "The shared demo reviewer can decide only on documents uploaded in demo mode.",
};

/** Records a reviewer's { decision: "approve" | "reject", reason, seen }. A rejection needs a reason. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await denyUnlessRole("admin");
  if (denied) return denied;
  const session = await getSession();
  if (!session) return Response.json({ error: "Please log in to continue." }, { status: 401 });

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const decision = cleanChoice(body?.decision, ["approve", "reject"]);
  const reason = cleanText(body?.reason ?? "", 0, 500);
  if (!isUuid(id) || !decision || typeof body.seen !== "string" || Number.isNaN(Date.parse(body.seen))) {
    return Response.json({ error: "Choose a company and a decision." }, { status: 400 });
  }
  if (reason === null || (decision === "reject" && reason.length < 10)) {
    return Response.json({ error: "Give a reason of 10 to 500 characters. The employer will see it." }, { status: 400 });
  }

  try {
    const { data, error } = await supabaseAdmin.rpc("review_company", {
      p_company_id: id,
      p_reviewer: session.profile_id,
      p_approve: decision === "approve",
      p_reason: reason,
      p_seen: body.seen,
      p_demo_reviewer: isDemoId(session.sidh_id),
    });
    assertOk(error, "review company");
    if (data === "done") return Response.json({ success: true });
    return Response.json({ error: PROBLEMS[data] }, { status: data === "not_allowed" ? 403 : 409 });
  } catch (error) {
    return errorResponse("admin/companies", error);
  }
}
