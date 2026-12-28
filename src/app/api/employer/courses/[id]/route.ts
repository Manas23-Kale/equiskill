import { denyUnlessRole } from "@/lib/auth";
import { companyProblem, sessionCompany } from "@/lib/company";
import { cleanCourse } from "@/lib/courses";
import { assertOk, errorResponse } from "@/lib/database";
import { cleanChoice, isUuid } from "@/lib/input";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const notFound = () => Response.json({ error: "This course was not found for your company." }, { status: 404 });

/** With { status }, publishes or unpublishes a course. Otherwise replaces its details. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await denyUnlessRole("employer");
  if (denied) return denied;
  const session = await sessionCompany();
  if ("response" in session) return session.response;
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const body = await request.json().catch(() => null);
  let changes: object;
  if (body?.status !== undefined) {
    const status = cleanChoice(body.status, ["open", "closed"]);
    if (!status) return Response.json({ error: "Choose open or closed." }, { status: 400 });
    changes = { status };
  } else {
    const cleaned = cleanCourse(body);
    if ("problem" in cleaned) return Response.json({ error: cleaned.problem }, { status: 400 });
    changes = cleaned.course;
  }

  try {
    if (body?.status !== "closed") {
      const allowed = await supabaseAdmin.rpc("require_verified_company", { p_company_id: session.companyId });
      const problem = companyProblem(allowed.error);
      if (problem) return problem;
      assertOk(allowed.error, "company check");
    }
    const { data, error } = await supabaseAdmin
      .from("courses")
      .update({ ...changes, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("company_id", session.companyId)
      .select("id");
    assertOk(error, "update course");
    return data?.length ? Response.json({ success: true }) : notFound();
  } catch (error) {
    return errorResponse("employer/courses", error);
  }
}
