import "server-only";
import { demoIsOn, isDemoId } from "@/lib/demo";
import { normalizeSidhId } from "@/lib/otp";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export interface LoginProfile {
  id: string;
  sidh_id: string;
  email: string;
  role: string;
  company_id: string | null;
  primary_phone: string | null;
}

const COLUMNS = "id, sidh_id, email, role, company_id, primary_phone";

/**
 * Finds the profile for { sidh_id, role? }. With a role, sidh_id may also be a
 * 10-digit mobile number, and a profile with another role counts as not found.
 * DEMO- profiles count as not found once demo logins are closed.
 * Never send the SIDH ID found from a mobile number back to the browser.
 */
export async function findLogin(body: { sidh_id?: unknown; role?: unknown } | null): Promise<LoginProfile | "ambiguous" | null> {
  const role = typeof body?.role === "string" ? body.role : null;

  const sidhId = normalizeSidhId(body?.sidh_id);
  if (sidhId) {
    const { data, error } = await supabaseAdmin.from("profiles").select(COLUMNS).eq("sidh_id", sidhId).maybeSingle();
    if (error) throw new Error(error.message);
    if (data && isDemoId(data.sidh_id) && !demoIsOn()) return null;
    if (data) return role && data.role !== role ? null : data;
  }

  const mobile = typeof body?.sidh_id === "string" && /^(?:\+?91)?(\d{10})$/.exec(body.sidh_id.replace(/[\s-]/g, ""));
  if (!mobile || !role) return null;
  let query = supabaseAdmin.from("profiles").select(COLUMNS).eq("primary_phone", `+91${mobile[1]}`).eq("role", role);
  if (!demoIsOn()) query = query.not("sidh_id", "like", "DEMO-%");
  const { data, error } = await query.limit(2);
  if (error) throw new Error(error.message);
  // Phone numbers are not unique, and picking one of several people would be wrong.
  return data.length > 1 ? "ambiguous" : (data[0] ?? null);
}
