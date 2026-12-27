import { denyUnlessRole, getSession } from "@/lib/auth";
import { getCandidateRecord } from "@/lib/portalData";

export async function GET() {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();

  try {
    const record = session && (await getCandidateRecord(session.profile_id));
    if (!record) return Response.json({ error: "Your profile was not found." }, { status: 404 });
    return Response.json(record, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("[candidate/me]", error);
    return Response.json({ error: "Could not load your record. Please try again." }, { status: 500 });
  }
}
