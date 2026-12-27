import { denyUnlessRole, getSession } from "@/lib/auth";
import { getEmployerOverview } from "@/lib/portalData";

/** company, jobs and hires are null or empty when the login has no linked company. */
export async function GET() {
  const denied = await denyUnlessRole("employer");
  if (denied) return denied;
  const session = await getSession();

  try {
    const overview = await getEmployerOverview(session?.company_id ?? null);
    return Response.json(overview, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("[employer/overview]", error);
    return Response.json({ error: "Could not load your company overview. Please try again." }, { status: 500 });
  }
}
