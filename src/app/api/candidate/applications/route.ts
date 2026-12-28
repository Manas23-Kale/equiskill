import { denyUnlessRole, getSession } from "@/lib/auth";
import { errorResponse, isMissingSchema, SetupError } from "@/lib/database";
import { cleanText, isUuid, redactContacts } from "@/lib/input";
import { phoneIsProven, PROVE_PHONE_FIRST } from "@/lib/portalData";
import { takeLimits, tooManyRequests } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_PER_HOUR = 30;

/** Applies to { job_id, message?, share_contact? } as the logged-in candidate. */
export async function POST(request: Request) {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();
  if (!session) return Response.json({ error: "Please log in to continue." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const message = cleanText(body?.message ?? "", 0, 500);
  if (!isUuid(body?.job_id)) return Response.json({ error: "Choose a listing to apply for." }, { status: 400 });
  if (message === null) return Response.json({ error: "The message can have up to 500 characters." }, { status: 400 });
  const shareContact = body.share_contact === true;

  try {
    if (shareContact && !(await phoneIsProven(session.profile_id))) {
      return Response.json({ error: PROVE_PHONE_FIRST }, { status: 409 });
    }
    const wait = await takeLimits([{ key: `apply:${session.profile_id}`, max: MAX_PER_HOUR, seconds: 60 * 60 }]);
    if (wait) return tooManyRequests(wait);

    const { data, error } = await supabaseAdmin.rpc("apply_to_job", {
      p_profile_id: session.profile_id,
      p_job_id: body.job_id,
      // Contact details reach the employer only through share_contact.
      p_message: redactContacts(message) || null,
      p_share_contact: shareContact,
    });
    if (error?.code === "23505") return Response.json({ error: "You have already applied for this." }, { status: 409 });
    if (error?.code === "P0002") return Response.json({ error: "This listing is no longer open." }, { status: 409 });
    if (isMissingSchema(error)) throw new SetupError();
    if (error) throw new Error(error.message);
    return Response.json({ success: true, application_id: data, status: "applied" }, { status: 201 });
  } catch (error) {
    return errorResponse("candidate/applications", error);
  }
}
