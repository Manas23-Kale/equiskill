import { denyUnlessRole } from "@/lib/auth";
import { companyProblem, sessionCompany } from "@/lib/company";
import { cleanCourse } from "@/lib/courses";
import { assertOk, errorResponse } from "@/lib/database";
import { takeLimits, tooManyRequests } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_PER_HOUR = 30;

/** Publishes a course's details for the session's company. Only the address of the course is kept, never its content. */
export async function POST(request: Request) {
  const denied = await denyUnlessRole("employer");
  if (denied) return denied;
  const session = await sessionCompany();
  if ("response" in session) return session.response;

  const cleaned = cleanCourse(await request.json().catch(() => null));
  if ("problem" in cleaned) return Response.json({ error: cleaned.problem }, { status: 400 });

  try {
    const allowed = await supabaseAdmin.rpc("require_verified_company", { p_company_id: session.companyId });
    const problem = companyProblem(allowed.error);
    if (problem) return problem;
    assertOk(allowed.error, "company check");
    const wait = await takeLimits([{ key: `course:${session.companyId}`, max: MAX_PER_HOUR, seconds: 60 * 60 }]);
    if (wait) return tooManyRequests(wait);

    const { data, error } = await supabaseAdmin
      .from("courses")
      .insert({ ...cleaned.course, company_id: session.companyId })
      .select("id")
      .single();
    assertOk(error, "create course");
    return Response.json({ success: true, id: data?.id }, { status: 201 });
  } catch (error) {
    return errorResponse("employer/courses", error);
  }
}
