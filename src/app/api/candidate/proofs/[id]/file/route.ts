import type { NextRequest } from "next/server";
import { denyUnlessRole, getSession } from "@/lib/auth";
import { openProof } from "@/lib/proofStorage";

/** Opens one stored document for the candidate who attached it. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();
  if (!session) return Response.json({ error: "Please log in to continue." }, { status: 401 });
  return openProof((await params).id, session);
}
