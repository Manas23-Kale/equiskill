import { denyUnlessRole, getSession } from "@/lib/auth";
import { openCompanyDocument } from "@/lib/company";

/** Opens a company's legal document for the employer whose company uploaded it. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await denyUnlessRole("employer");
  if (denied) return denied;
  const session = await getSession();
  if (!session) return Response.json({ error: "Please log in to continue." }, { status: 401 });
  return openCompanyDocument((await params).id, session);
}
