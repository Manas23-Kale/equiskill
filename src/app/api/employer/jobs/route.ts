import { denyUnlessRole } from "@/lib/auth";
import { companyProblem, sessionCompany } from "@/lib/company";
import { assertOk, errorResponse } from "@/lib/database";
import { cleanSkills, cleanText } from "@/lib/input";
import { takeLimits, tooManyRequests } from "@/lib/rateLimit";
import { SECTORS, STATES } from "@/lib/reference";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_PAY = 1_000_000;
// Each new job can alert many candidates.
const MAX_PER_HOUR = 30;

/**
 * Publishes a listing for the verified company in the session, and alerts candidates who suit a new job.
 * Any company_id in the body is ignored.
 */
export async function POST(request: Request) {
  const denied = await denyUnlessRole("employer");
  if (denied) return denied;
  const session = await sessionCompany();
  if ("response" in session) return session.response;

  const body = await request.json().catch(() => null);
  const text = (value: unknown) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");
  const title = text(body?.title);
  const district = text(body?.district);
  const { listing_type: type, sector, state, min_salary: min, max_salary: max } = body ?? {};
  const validPay = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 0 && Number(value) <= MAX_PAY;

  if (type !== "job" && type !== "program") return badRequest("Choose a job or a skilling program.");
  if (title.length < 3 || title.length > 100) return badRequest("Enter a title of 3 to 100 characters.");
  if (!SECTORS.includes(sector)) return badRequest("Choose a sector from the list.");
  if (typeof state !== "string" || !Object.hasOwn(STATES, state)) return badRequest("Choose a state from the list.");
  if (district.length < 2 || district.length > 60) return badRequest("Enter a district of 2 to 60 characters.");
  if (!validPay(min) || !validPay(max)) return badRequest("Enter monthly pay in whole rupees, up to 10,00,000.");
  const skills = cleanSkills(body.required_skills ?? []);
  const description = cleanText(body.description ?? "", 0, 1000);
  if (!skills) return badRequest("Enter up to 30 skills of 2 to 50 characters each.");
  if (description === null) return badRequest("The description can have up to 1,000 characters.");
  if (max < min) return badRequest("Maximum pay must not be less than minimum pay.");

  try {
    const wait = await takeLimits([{ key: `listing:${session.companyId}`, max: MAX_PER_HOUR, seconds: 60 * 60 }]);
    if (wait) return tooManyRequests(wait);
    const { data, error } = await supabaseAdmin
      .rpc("publish_listing", {
        p_company_id: session.companyId,
        p: {
          listing_type: type,
          title,
          required_skills: skills,
          description: description || null,
          sector,
          state,
          district,
          min_salary: min,
          max_salary: max,
        },
      })
      .maybeSingle();
    const problem = companyProblem(error);
    if (problem) return problem;
    assertOk(error, "publish listing");
    const { id, alerted } = data as { id: string; alerted: number };
    return Response.json({ job: { id, title, status: "open", listing_type: type }, alerted }, { status: 201 });
  } catch (error) {
    return errorResponse("employer/jobs", error);
  }
}

function badRequest(error: string) {
  return Response.json({ error }, { status: 400 });
}
