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

const cloudinaryServerEnvSchema = z.object({
  NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: z.string().trim().min(1),
  CLOUDINARY_API_KEY: z.string().trim().min(1),
  CLOUDINARY_API_SECRET: z.string().trim().min(1),
  CLOUDINARY_UPLOAD_FOLDER: z.string().trim().min(1).default("thrisus/dev"),
});

export interface CloudinaryServerEnv {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  uploadFolder: string;
}

export function getCloudinaryServerEnv(): CloudinaryServerEnv | null {
  const parsed = cloudinaryServerEnvSchema.safeParse({
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME:
      process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
    CLOUDINARY_UPLOAD_FOLDER: process.env.CLOUDINARY_UPLOAD_FOLDER || "thrisus/dev",
  });

  if (!parsed.success) {
    return null;
  }

  // Reject unconfigured .env.example placeholders
  if (
    parsed.data.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME.startsWith("replace_with_") ||
    parsed.data.CLOUDINARY_API_KEY.startsWith("replace_with_") ||
    parsed.data.CLOUDINARY_API_SECRET.startsWith("replace_with_")
  ) {
    return null;
  }

  return {
    cloudName: parsed.data.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    apiKey: parsed.data.CLOUDINARY_API_KEY,
    apiSecret: parsed.data.CLOUDINARY_API_SECRET,
    uploadFolder: parsed.data.CLOUDINARY_UPLOAD_FOLDER,
  };
}
