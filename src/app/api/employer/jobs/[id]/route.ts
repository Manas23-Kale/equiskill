import { denyUnlessRole } from "@/lib/auth";
import { companyProblem, sessionCompany } from "@/lib/company";
import { assertOk, errorResponse } from "@/lib/database";
import { cleanChoice, isUuid } from "@/lib/input";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Closes or reopens { status } one of the session company's own listings. Applications are kept. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await denyUnlessRole("employer");
  if (denied) return denied;
  const session = await sessionCompany();
  if ("response" in session) return session.response;

  const { id } = await params;
  const status = cleanChoice((await request.json().catch(() => null))?.status, ["open", "closed"]);
  if (!status) return Response.json({ error: "Choose open or closed." }, { status: 400 });

  try {
    const { data, error } = isUuid(id)
      ? await supabaseAdmin.rpc("set_listing_status", { p_id: id, p_company_id: session.companyId, p_status: status })
      : { data: null, error: null };
    const problem = companyProblem(error);
    if (problem) return problem;
    assertOk(error, "listing status");
    if (data === null) return Response.json({ error: "This listing was not found for your company." }, { status: 404 });
    return Response.json({ success: true, status, alerted: data });
  } catch (error) {
    return errorResponse("employer/jobs", error);
  }
}
