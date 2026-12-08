import { createBrowserClient } from "@supabase/ssr";
import { getPublicSupabaseEnv } from "@/lib/env.public";
import type { Database } from "@/types/database.types";

/**
 * Browser-safe Supabase client using the publishable key under RLS.
 * Never import admin/service-role clients in client code.
 */
export function createSupabaseBrowserClient() {
  const { supabaseUrl, supabasePublishableKey } = getPublicSupabaseEnv();
  return createBrowserClient<Database>(supabaseUrl, supabasePublishableKey);
}
