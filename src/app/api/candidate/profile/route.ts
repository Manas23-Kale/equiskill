import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { cleanChoice, cleanSkills, cleanText, redactContacts } from "@/lib/input";
import { QUALIFICATIONS } from "@/lib/reference";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Saves the logged-in candidate's skills profile and sharing choices. */
export async function PUT(request: Request) {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();

  const body = await request.json().catch(() => null);
  const summary = cleanText(body?.summary ?? "", 0, 1000);
  const skills = cleanSkills(body?.skills);
  const years = body?.experience_years ?? null;
  const qualification = body?.qualification ? cleanChoice(body.qualification, QUALIFICATIONS) : null;
  if (summary === null) return badRequest("The summary can have up to 1,000 characters.");
  if (!skills) return badRequest("Enter up to 30 skills of 2 to 50 characters each.");
  if (body.qualification && !qualification) return badRequest("Choose a qualification from the list.");
  if (years !== null && (!Number.isInteger(years) || years < 0 || years > 60)) {
    return badRequest("Years of experience must be a whole number from 0 to 60.");
  }

  const visible = body.visible_to_employers === true;
  try {
    const { error } = await supabaseAdmin.rpc("save_candidate_profile", {
      p_profile_id: session?.profile_id,
      p: {
        qualification,
        experience_years: years,
        // Contact details go to employers only through the share_contact choice.
        summary: redactContacts(summary),
        skills: skills.map(redactContacts),
        visible_to_employers: visible,
        share_contact: visible && body.share_contact === true,
        consent_followup: body.consent_followup === true,
      },
    });
    assertOk(error, "save profile");
    return Response.json({ success: true });
  } catch (error) {
    return errorResponse("candidate/profile", error);
  }
}

function badRequest(error: string) {
  return Response.json({ error }, { status: 400 });
}
