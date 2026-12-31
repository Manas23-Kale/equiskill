import "server-only";
import { authMessage } from "@/i18n/authMessages";
import type { Locale } from "@/i18n/locales";

// Codes PostgreSQL and the Supabase API use for a missing table, column, function or relationship.
const MISSING_CODES = new Set(["42P01", "42703", "42883", "PGRST200", "PGRST202", "PGRST204", "PGRST205"]);

/** True when a migration in supabase/ has not been run yet. */
export const isMissingSchema = (error: { code?: string } | null) => MISSING_CODES.has(error?.code ?? "");

export class SetupError extends Error {
  constructor(message = "This feature is not set up yet. Run supabase/phase5_platform.sql and the later phase files, in order, in Supabase first.") {
    super(message);
  }
}

/** Throws a readable error for a failed query. */
export function assertOk(error: { code?: string; message: string } | null, label: string): void {
  if (!error) return;
  if (isMissingSchema(error)) throw new SetupError();
  throw new Error(`${label}: ${error.message}`);
}

/** The response for anything thrown in a route: setup problems are explained, others are only logged. */
export function errorResponse(label: string, error: unknown, locale: Locale = "en"): Response {
  console.error(`[${label}]`, error instanceof Error ? error.message : error);
  if (error instanceof SetupError) {
    return Response.json({ error: locale === "en" ? error.message : authMessage(locale, "notSetUp") }, { status: 503 });
  }
  return Response.json({ error: authMessage(locale, "failed") }, { status: 500 });
}

/** For pages: returns a message to show when a migration is missing. Other errors reach the error page. */
export async function loadOrSetup<T>(load: () => Promise<T>): Promise<{ data: T; setup: null } | { data: null; setup: string }> {
  try {
    return { data: await load(), setup: null };
  } catch (error) {
    if (error instanceof SetupError) return { data: null, setup: error.message };
    throw error;
  }
}
