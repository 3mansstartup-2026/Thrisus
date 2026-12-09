import { z } from "zod";

const publicSupabaseEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

export interface PublicSupabaseEnv {
  supabaseUrl: string;
  supabasePublishableKey: string;
}

export function getPublicSupabaseEnv(): PublicSupabaseEnv {
  const parsed = publicSupabaseEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });

  if (!parsed.success) {
    throw new Error(
      "Missing or invalid public Supabase environment variables (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)."
    );
  }

  return {
    supabaseUrl: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: parsed.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

export function hasPublicSupabaseEnv(): boolean {
  return publicSupabaseEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  }).success;
}

export function getPublicRazorpayKeyId(): string | null {
  const raw = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim();
  if (!raw || raw.startsWith("rzp_test_replace_") || raw.startsWith("replace_with_")) {
    return null;
  }
  const appEnv = (process.env.APP_ENV ?? process.env.NEXT_PUBLIC_SITE_ENV ?? "local").trim();
  if (appEnv !== "production" && !raw.startsWith("rzp_test_")) {
    throw new Error(
      "Non-production environments must use Razorpay TEST MODE keys (rzp_test_*)."
    );
  }
  return raw;
}
