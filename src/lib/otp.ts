import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const OTP_TTL_SECONDS = 5 * 60;
export const OTP_MAX_ATTEMPTS = 5;

export function generateOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/** The SIDH ID is part of the hash, so a code only works for the ID it was issued to. */
export function hashOtp(sidhId: string, code: string): string {
  const secret = process.env.OTP_HASH_SECRET;
  if (!secret) throw new Error("OTP_HASH_SECRET must be set.");
  return createHmac("sha256", secret).update(`otp:${sidhId}:${code}`).digest("hex");
}

export function verifyOtp(sidhId: string, code: string, storedHash: string): boolean {
  const expected = Buffer.from(storedHash, "hex");
  const actual = Buffer.from(hashOtp(sidhId, code), "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** SIDH IDs are stored in upper case; accept any case from the user. */
export function normalizeSidhId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const sidhId = value.trim().toUpperCase();
  return /^[A-Z0-9_-]{3,40}$/.test(sidhId) ? sidhId : null;
}
