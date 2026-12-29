import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { demoIsOn, isDemoId } from "@/lib/demo";

export type Role = "candidate" | "employer" | "admin";

export interface Session {
  profile_id: string;
  sidh_id: string;
  role: Role;
  company_id: string | null;
}

export const PORTAL_PATHS: Record<Role, string> = {
  candidate: "/candidate",
  employer: "/employer",
  admin: "/admin",
};

const COOKIE_NAME = "equiskill_session";
const SESSION_TTL_SECONDS = 8 * 60 * 60;

// The "session:" prefix keeps these signatures distinct from OTP hashes, which share the secret.
function sign(payload: string): Buffer {
  const secret = process.env.OTP_HASH_SECRET;
  if (!secret) throw new Error("OTP_HASH_SECRET must be set.");
  return createHmac("sha256", secret).update(`session:${payload}`).digest();
}

/** Call from a Route Handler or Server Function: cookies cannot be set while rendering. */
export async function createSession(session: Session): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ ...session, exp })).toString("base64url");
  (await cookies()).set(COOKIE_NAME, `${payload}.${sign(payload).toString("base64url")}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function getSession(): Promise<Session | null> {
  const [payload, signature] = (await cookies()).get(COOKIE_NAME)?.value.split(".") ?? [];
  if (!payload || !signature) return null;

  const expected = sign(payload);
  const actual = Buffer.from(signature, "base64url");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  // The signature is valid, so this is JSON that createSession wrote.
  const { exp, ...session } = JSON.parse(Buffer.from(payload, "base64url").toString()) as Session & { exp: number };
  // Expiry must be checked against the real request time, never during a prerender or prefetch.
  await connection();
  if (exp <= Date.now() / 1000) return null;
  // Closing demo logins also ends the demo sessions that are already open. There is no demo reviewer any more.
  return isDemoId(session.sidh_id) && (!demoIsOn() || session.role === "admin") ? null : session;
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}

/** Returns the error response to send, or null when the caller has the role. */
export async function denyUnlessRole(role: Role): Promise<Response | null> {
  const session = await getSession();
  if (!session) return Response.json({ error: "Please log in to continue." }, { status: 401 });
  if (session.role !== role) {
    return Response.json({ error: "You do not have access to this service." }, { status: 403 });
  }
  return null;
}

/** For portal pages: sends visitors to login, and logged-in users to their own portal. */
export async function requirePortalSession(role: Role): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(`/login?role=${role}`);
  if (session.role !== role) redirect(PORTAL_PATHS[session.role]);
  return session;
}
