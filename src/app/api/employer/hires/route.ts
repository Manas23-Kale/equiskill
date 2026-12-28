import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { isUuid } from "@/lib/input";
import { saveOutcome } from "@/lib/outcomeUpdates";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Confirms { candidate_outcome_id } as a real hire. Works only for the session's own verified company. */
export async function POST(request: Request) {
  const denied = await denyUnlessRole("employer");
  if (denied) return denied;
  const session = await getSession();
  if (!session?.company_id) return Response.json({ error: "No company is linked to this login." }, { status: 409 });

  const body = await request.json().catch(() => null);
  if (!isUuid(body?.candidate_outcome_id)) return Response.json({ error: "Choose a hire to confirm." }, { status: 400 });

  try {
    const company = await supabaseAdmin.from("companies").select("verified").eq("id", session.company_id).maybeSingle();
    assertOk(company.error, "company");
    if (!company.data?.verified) {
      return Response.json({ error: "Your company must be verified before it can confirm hires." }, { status: 403 });
    }
    const hire = await supabaseAdmin
      .from("candidate_outcomes")
      .select("id")
      .eq("id", body.candidate_outcome_id)
      .eq("company_id", session.company_id)
      .maybeSingle();
    assertOk(hire.error, "hire");
    if (!hire.data) return Response.json({ error: "This hire was not found for your company." }, { status: 404 });

    const { error } = await supabaseAdmin.from("outcome_verifications").upsert({
      candidate_outcome_id: hire.data.id,
      employer_confirmed_at: new Date().toISOString(),
      employer_confirmed_by: session.profile_id,
    });
    assertOk(error, "confirm hire");
    return Response.json({ success: true });
  } catch (error) {
    return errorResponse("employer/hires", error);
  }
}

/** Updates { candidate_outcome_id, seen, employment_status, retention_months, monthly_salary?, note? } for the company's own hire. */
export async function PATCH(request: Request) {
  const denied = await denyUnlessRole("employer");
  if (denied) return denied;
  const session = await getSession();
  if (!session?.company_id) return Response.json({ error: "No company is linked to this login." }, { status: 409 });
  const body = await request.json().catch(() => null);
  return saveOutcome(body?.candidate_outcome_id, body, session);
}
