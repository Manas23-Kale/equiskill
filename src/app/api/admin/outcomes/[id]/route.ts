import { denyUnlessRole, getSession } from "@/lib/auth";
import { errorResponse } from "@/lib/database";
import { isUuid } from "@/lib/input";
import { getOutcomeForReview, saveOutcome } from "@/lib/outcomeUpdates";

type Context = { params: Promise<{ id: string }> };

/** One outcome, its history and the companies to choose from. */
export async function GET(_request: Request, { params }: Context) {
  const denied = await denyUnlessRole("admin");
  if (denied) return denied;
  const { id } = await params;
  try {
    const review = isUuid(id) ? await getOutcomeForReview(id) : null;
    if (!review) return Response.json({ error: "This record was not found." }, { status: 404 });
    return Response.json(review, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse("admin/outcomes", error);
  }
}

/** Updates training, work, pay, months in work or follow-up. See saveOutcome for the fields. */
export async function PATCH(request: Request, { params }: Context) {
  const denied = await denyUnlessRole("admin");
  if (denied) return denied;
  const session = await getSession();
  if (!session) return Response.json({ error: "Please log in to continue." }, { status: 401 });
  return saveOutcome((await params).id, await request.json().catch(() => null), session);
}
