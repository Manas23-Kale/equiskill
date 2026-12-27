import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !anonKey) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set.");
}

/** Safe in the browser: RLS limits it to states, verified companies and their open jobs. */
export const supabaseClient = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
