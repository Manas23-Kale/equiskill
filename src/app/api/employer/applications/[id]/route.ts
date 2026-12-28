import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { cleanChoice, isUuid } from "@/lib/input";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Sets { status } on an application to one of the session company's own listings. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await denyUnlessRole("employer");
  if (denied) return denied;
  const session = await getSession();
  if (!session?.company_id) return Response.json({ error: "No company is linked to this login." }, { status: 409 });

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const status = cleanChoice(body?.status, ["in_review", "shortlisted", "selected", "rejected"]);
  if (!status) return Response.json({ error: "Choose a status from the list." }, { status: 400 });

  try {
    const company = await supabaseAdmin.from("companies").select("verified").eq("id", session.company_id).maybeSingle();
    assertOk(company.error, "company");
    if (!company.data?.verified) {
      return Response.json({ error: "Your company must be verified before it can handle applications." }, { status: 403 });
    }
    const { data, error } = isUuid(id)
      ? await supabaseAdmin.rpc("set_application_status", { p_id: id, p_company_id: session.company_id, p_status: status })
      : { data: false, error: null };
    assertOk(error, "application status");
    if (!data) return Response.json({ error: "This application was not found for your company." }, { status: 404 });
    return Response.json({ success: true, status });
  } catch (error) {
    return errorResponse("employer/applications", error);
  }
}
