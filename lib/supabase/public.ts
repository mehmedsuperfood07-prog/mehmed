import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

// Anonymous, cookie-free client for public pages. Reading cookies (as the
// session-aware server.ts client does) forces Next to render every request
// from scratch; public content needs no session, so this keeps those routes
// cacheable (ISR). Same anon key + RLS as any site visitor.
export function createClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } },
  );
}
