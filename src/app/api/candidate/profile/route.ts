import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { cleanProfileDetails } from "@/lib/profileInput";
import { getCandidateProfile, phoneIsProven, PROVE_PHONE_FIRST } from "@/lib/portalData";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Saves the logged-in candidate's skills profile and sharing choices, until they change or delete them. */
export async function PUT(request: Request) {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();
  if (!session) return Response.json({ error: "Please log in to continue." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const details = cleanProfileDetails(body);
  if ("problem" in details) return Response.json({ error: details.problem }, { status: 400 });

  const visible = body.visible_to_employers === true;
  const shareContact = visible && body.share_contact === true;
  const followup = body.consent_followup === true;
  try {
    if ((shareContact || followup) && !(await phoneIsProven(session.profile_id))) {
      return Response.json({ error: PROVE_PHONE_FIRST }, { status: 409 });
    }
    const { error } = await supabaseAdmin.rpc("save_candidate_choices", {
      p_profile_id: session.profile_id,
      p: {
        ...details,
        visible_to_employers: visible,
        share_contact: shareContact,
        share_certificates: body.share_certificates === true,
        consent_followup: followup,
        job_alerts: body.job_alerts === true,
      },
    });
    assertOk(error, "save profile");
    return Response.json({ success: true });
  } catch (error) {
    return errorResponse("candidate/profile", error);
  }
}

/** Deletes the saved details and any resume draft, and stops sharing and job alerts. Call consent is kept. */
export async function DELETE() {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();
  if (!session) return Response.json({ error: "Please log in to continue." }, { status: 401 });

  try {
    const saved = await getCandidateProfile(session.profile_id);
    const { error } = await supabaseAdmin.rpc("save_candidate_choices", {
      p_profile_id: session.profile_id,
      p: {
        qualification: null,
        experience_years: null,
        summary: "",
        skills: [],
        visible_to_employers: false,
        share_contact: false,
        share_certificates: false,
        job_alerts: false,
        consent_followup: saved?.consent_followup ?? false,
      },
    });
    assertOk(error, "delete profile");
    return Response.json({ success: true });
  } catch (error) {
    return errorResponse("candidate/profile", error);
  }
}
