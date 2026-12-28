import "server-only";
import { demoIsOn, isDemoId, isDemoLogin } from "@/lib/demo";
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

/** The 10 digits of a mobile number typed with or without +91, or null. */
export const typedMobile = (value: unknown): string | null =>
  (typeof value === "string" && /^(?:\+?91)?(\d{10})$/.exec(value.replace(/[\s-]/g, ""))?.[1]) || null;

/**
 * Finds the profile for { sidh_id, role? }. With a role, sidh_id may also be a
 * 10-digit mobile number, and a profile with another role counts as not found.
 * So does a number shared by several accounts, because picking one could be wrong.
 * Sample people cannot log in, except the three demo logins while they are open.
 * Never send the SIDH ID found from a mobile number back to the browser.
 */
export async function findLogin(body: { sidh_id?: unknown; role?: unknown } | null): Promise<LoginProfile | null> {
  const role = typeof body?.role === "string" ? body.role : null;

  const sidhId = normalizeSidhId(body?.sidh_id);
  if (sidhId) {
    if (isDemoId(sidhId) && !(isDemoLogin(sidhId) && demoIsOn())) return null;
    const { data, error } = await supabaseAdmin.from("profiles").select(COLUMNS).eq("sidh_id", sidhId).maybeSingle();
    if (error) throw new Error(error.message);
    if (data) return role && data.role !== role ? null : data;
  }

  const mobile = typedMobile(body?.sidh_id);
  if (!mobile || !role) return null;
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select(COLUMNS)
    .eq("primary_phone", `+91${mobile}`)
    .eq("role", role)
    .not("sidh_id", "like", "DEMO-%")
    .limit(2);
  if (error) throw new Error(error.message);
  return data.length === 1 ? data[0] : null;
}
