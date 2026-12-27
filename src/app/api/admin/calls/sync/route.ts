import { denyUnlessRole } from "@/lib/auth";
import { syncCalls } from "@/lib/calls";
import { errorResponse } from "@/lib/database";

/** Brings unfinished calls up to date from Twilio. */
export async function POST() {
  const denied = await denyUnlessRole("admin");
  if (denied) return denied;
  try {
    return Response.json({ success: true, not_checked: await syncCalls() });
  } catch (error) {
    return errorResponse("admin/calls/sync", error);
  }
}
