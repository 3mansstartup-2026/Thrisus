import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServerSupabaseEnv } from "@/lib/env.server";
import type { Database } from "@/types/database.types";

/**
 * Trusted server-only Supabase admin client (bypasses RLS).
 * Caller MUST authenticate and authorize the request before invoking this client.
 */
export function createSupabaseAdminClient() {
  const { supabaseUrl, supabaseServiceRoleKey } = getServerSupabaseEnv();

  return createClient<Database>(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
