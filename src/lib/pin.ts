import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { authMessage } from "@/i18n/authMessages";
import type { Locale } from "@/i18n/locales";
import { assertOk } from "@/lib/database";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const KEY_BYTES = 32;
const COMMON = ["112233", "121212", "123123", "123321", "101010", "202020", "131313", "102030"];

/** Why a new PIN cannot be used, or null when it is fine. */
export function pinProblem(pin: unknown, phone: string | null, locale: Locale = "en"): string | null {
  if (typeof pin !== "string" || !/^\d{6}$/.test(pin)) return authMessage(locale, "pinDigits");
  const steps = new Set([...pin].slice(1).map((digit, index) => Number(digit) - Number(pin[index])));
  const isRun = steps.size === 1 && [0, 1, -1].includes([...steps][0]);
  if (isRun || COMMON.includes(pin) || phone?.includes(pin)) {
    return authMessage(locale, "pinTooEasy");
  }
  return null;
}

/** Slow on purpose. The server secret means a copy of the database alone is not enough to guess PINs. */
function derive(pin: string, salt: Buffer): Promise<Buffer> {
  const secret = process.env.PIN_HASH_SECRET || process.env.OTP_HASH_SECRET;
  if (!secret) throw new Error("OTP_HASH_SECRET must be set.");
  const keyed = createHmac("sha256", secret).update(`pin:${pin}`).digest();
  return new Promise((resolve, reject) => {
    scrypt(keyed, salt, KEY_BYTES, { N: 16384, r: 8, p: 1 }, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString("hex")}:${(await derive(pin, salt)).toString("hex")}`;
}

/** Takes about as long when there is no account or no PIN, so timing does not show which IDs exist. */
export async function pinMatches(profileId: string | null, pin: string): Promise<boolean> {
  let stored: string | undefined;
  if (profileId) {
    const { data, error } = await supabaseAdmin.from("login_pins").select("pin_hash").eq("profile_id", profileId).maybeSingle();
    assertOk(error, "login pin");
    stored = data?.pin_hash;
  }
  const [, salt, hash] = stored?.split(":") ?? [];
  const actual = await derive(pin, Buffer.from(salt ?? "00", "hex"));
  const expected = Buffer.from(hash ?? "", "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function savePin(profileId: string, pin: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from("login_pins")
    .upsert({ profile_id: profileId, pin_hash: await hashPin(pin), updated_at: new Date().toISOString() });
  assertOk(error, "save pin");
}
