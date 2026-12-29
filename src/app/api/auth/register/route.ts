import { after } from "next/server";
import { cleanRegistration } from "@/lib/company";
import { errorResponse, SetupError, isMissingSchema } from "@/lib/database";
import { demoIsOn } from "@/lib/demo";
import { cleanChoice, cleanEmail, cleanMobile, cleanSector, cleanState, cleanText } from "@/lib/input";
import { confirmNewEmail } from "@/lib/otpCodes";
import { emailOtpIsOn } from "@/lib/otpDelivery";
import { hashPin, pinProblem } from "@/lib/pin";
import { perAddress, takeLimits, tooManyRequests } from "@/lib/rateLimit";
import { EMPLOYMENT_LABELS, GRADUATE_LABELS, QUALIFICATIONS } from "@/lib/reference";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { sendWelcome } from "@/lib/welcome";

// Anyone can call this route, so cap how many accounts can be created overall.
const MAX_PER_HOUR = 100;
// A training centre may share one address.
const MAX_PER_ADDRESS = 40;
const MAX_CODES_PER_ADDRESS = 60;
const CODE_WINDOW_SECONDS = 15 * 60;
const ALREADY_REGISTERED = "This mobile number is already registered for this role. Log in instead.";

/**
 * Creates an unverified candidate or employer account. Reviewer accounts cannot be self-registered.
 * With email connected, the first request only sends a code to the address and answers 202. The same
 * request with { otp_code } then creates the account, so a mistyped address never gets one.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  const role = cleanChoice(body?.role, ["candidate", "employer"]);
  if (!role) return badRequest("Choose candidate or employer.");
  if (body.consent_terms !== true) return badRequest("Agree to the terms of use and privacy notes to register.");

  const account = {
    role,
    full_name: cleanText(body.full_name, 2, 100),
    email: cleanEmail(body.email),
    primary_phone: cleanMobile(body.primary_phone),
    state: cleanState(body.state),
    district: cleanText(body.district, 2, 60),
    sector: cleanSector(body.sector),
  };
  if (!account.full_name) return badRequest("Enter your full name.");
  if (!account.primary_phone) return badRequest("Enter a 10-digit Indian mobile number.");
  if (!account.email) return badRequest("Enter a valid email address.");
  if (!account.state) return badRequest("Choose a state from the list.");
  if (!account.district) return badRequest("Enter your district.");
  if (!account.sector) return badRequest("Choose a sector from the list.");

  const secondaryPhone = body.secondary_phone ? cleanMobile(body.secondary_phone) : null;
  if (body.secondary_phone && !secondaryPhone) return badRequest("The secondary phone must be a 10-digit Indian mobile number.");
  if (secondaryPhone === account.primary_phone) return badRequest("The secondary phone must be different from your own.");

  const weakPin = pinProblem(body.pin, account.primary_phone);
  if (weakPin) return badRequest(weakPin);

  let details;
  if (role === "employer") {
    const companyName = cleanText(body.company_name, 2, 120);
    if (!companyName) return badRequest("Enter your company name.");
    const registration = cleanRegistration(body);
    if ("problem" in registration) return badRequest(registration.problem);
    details = { company_name: companyName, ...registration.registration };
  } else {
    // Nobody has proved yet that this phone is theirs, so in real use sharing and calls stay off
    // until the person logs in with an OTP by SMS and turns them on.
    const canChoose = demoIsOn();
    const visible = canChoose && body.visible_to_employers === true;
    details = {
      training_provider: cleanText(body.training_provider, 2, 120),
      qualification: cleanChoice(body.qualification, QUALIFICATIONS),
      graduate_status: cleanChoice(body.graduate_status, Object.keys(GRADUATE_LABELS)),
      employment_status: cleanChoice(body.employment_status, Object.keys(EMPLOYMENT_LABELS)),
      visible_to_employers: visible,
      share_contact: visible && body.share_contact === true,
      consent_followup: canChoose && body.consent_followup === true,
    };
    if (!details.training_provider) return badRequest("Enter your training provider.");
    if (!details.qualification) return badRequest("Choose your qualification.");
    if (!details.graduate_status) return badRequest("Choose your training status.");
    if (!details.employment_status) return badRequest("Choose your employment status.");
  }

  try {
    const recent = await supabaseAdmin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("registration_source", "self_registered")
      .gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());
    // Count-only requests return no error details, so a missing column shows up as an empty message.
    if (recent.error) throw recent.error.message ? new Error(recent.error.message) : new SetupError();
    if ((recent.count ?? 0) >= MAX_PER_HOUR) {
      return Response.json({ error: "Registration is busy. Please try again in an hour." }, { status: 429 });
    }

    if (emailOtpIsOn()) {
      const codeWait = await takeLimits([perAddress(request, "register-code", MAX_CODES_PER_ADDRESS, CODE_WINDOW_SECONDS)]);
      if (codeWait) return tooManyRequests(codeWait);
      const taken = await supabaseAdmin.from("profiles").select("id").eq("primary_phone", account.primary_phone).eq("role", role).limit(1);
      if (taken.error) throw new Error(taken.error.message);
      if (taken.data.length > 0) return Response.json({ error: ALREADY_REGISTERED }, { status: 409 });
      const answer = await confirmNewEmail(account.email, body.otp_code);
      if (answer) return answer;
    }

    const wait = await takeLimits([perAddress(request, "register", MAX_PER_ADDRESS, 60 * 60)]);
    if (wait) return tooManyRequests(wait);

    const { data, error } = await supabaseAdmin.rpc(role === "employer" ? "register_employer" : "register_with_pin", {
      p: { ...account, secondary_phone: secondaryPhone, ...details },
      p_pin_hash: await hashPin(body.pin),
    });
    if (error?.code === "23505") {
      return Response.json({ error: ALREADY_REGISTERED }, { status: 409 });
    }
    if (isMissingSchema(error)) throw new SetupError();
    if (error) throw new Error(error.message);
    // After the reply, so a slow or failing mail server never holds up a registration.
    const welcome = { email: account.email, name: account.full_name, loginId: String(data), role };
    after(() => sendWelcome(welcome));
    return Response.json({ success: true, login_id: data, role, verification_status: "unverified" }, { status: 201 });
  } catch (error) {
    return errorResponse("register", error);
  }
}

function badRequest(error: string | undefined) {
  return Response.json({ error }, { status: 400 });
}
