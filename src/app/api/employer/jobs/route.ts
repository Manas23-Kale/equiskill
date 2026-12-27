import { denyUnlessRole, getSession } from "@/lib/auth";
import { SECTORS, STATES } from "@/lib/reference";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_PAY = 1_000_000;

/** Creates an open listing for the company in the session. Any company_id in the body is ignored. */
export async function POST(request: Request) {
  const denied = await denyUnlessRole("employer");
  if (denied) return denied;
  const companyId = (await getSession())?.company_id;
  if (!companyId) {
    return Response.json({ error: "No company is linked to this login, so it cannot create listings." }, { status: 409 });
  }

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
  if (max < min) return badRequest("Maximum pay must not be less than minimum pay.");

  const { data, error } = await supabaseAdmin
    .from("jobs")
    .insert({
      company_id: companyId,
      // The jobs table has no type column, so the title says when a listing is a program.
      title: type === "program" ? `Skilling Program: ${title}` : title,
      sector,
      state,
      district,
      min_salary: min,
      max_salary: max,
      status: "open",
    })
    .select("id, title, status")
    .single();
  if (error) {
    console.error("[employer/jobs]", error.message);
    return Response.json({ error: "Could not create the listing. Please try again." }, { status: 500 });
  }
  return Response.json({ job: data }, { status: 201 });
}

function badRequest(error: string) {
  return Response.json({ error }, { status: 400 });
}
