import "server-only";
import { z } from "zod";
import { getPublicSupabaseEnv } from "./env.public";

const serverSupabaseEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

export interface ServerSupabaseEnv {
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
}

export function getServerSupabaseEnv(): ServerSupabaseEnv {
  const publicEnv = getPublicSupabaseEnv();
  const parsed = serverSupabaseEnvSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });

  if (!parsed.success) {
    throw new Error(
      "Missing server-only environment variable SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  return {
    supabaseUrl: publicEnv.supabaseUrl,
    supabaseServiceRoleKey: parsed.data.SUPABASE_SERVICE_ROLE_KEY,
  };
}
