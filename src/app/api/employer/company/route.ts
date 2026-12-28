import { denyUnlessRole } from "@/lib/auth";
import { cleanRegistration, companyProblem, sessionCompany } from "@/lib/company";
import { assertOk, errorResponse } from "@/lib/database";
import { cleanSector, cleanState, cleanText } from "@/lib/input";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Corrects the company's details and sends it to the reviewers again. Closed once the company is verified. */
export async function PUT(request: Request) {
  const denied = await denyUnlessRole("employer");
  if (denied) return denied;
  const session = await sessionCompany();
  if ("response" in session) return session.response;

  const body = await request.json().catch(() => null);
  const details = {
    name: cleanText(body?.name, 2, 120),
    sector: cleanSector(body?.sector),
    state: cleanState(body?.state),
    district: cleanText(body?.district, 2, 60),
  };
  const registration = cleanRegistration(body);
  if (Object.values(details).includes(null)) {
    return Response.json({ error: "Enter the company's name, sector, state and district." }, { status: 400 });
  }
  if ("problem" in registration) return Response.json({ error: registration.problem }, { status: 400 });

  try {
    const { error } = await supabaseAdmin.rpc("submit_company", {
      p_company_id: session.companyId,
      p: { ...details, ...registration.registration },
    });
    const problem = companyProblem(error);
    if (problem) return problem;
    assertOk(error, "submit company");
    return Response.json({ success: true, status: "pending" });
  } catch (error) {
    return errorResponse("employer/company", error);
  }
}
