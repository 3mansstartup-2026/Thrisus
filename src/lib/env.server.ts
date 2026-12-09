import "server-only";
import { z } from "zod";
import { getPublicRazorpayKeyId, getPublicSupabaseEnv } from "./env.public";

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

const razorpayServerEnvSchema = z.object({
  RAZORPAY_KEY_SECRET: z.string().trim().min(8),
  RAZORPAY_WEBHOOK_SECRET: z.string().trim().min(8).optional(),
});

export interface RazorpayServerEnv {
  keyId: string;
  keySecret: string;
  webhookSecret: string | null;
}

export function getRazorpayServerEnv(): RazorpayServerEnv | null {
  const keyId = getPublicRazorpayKeyId();
  if (!keyId) {
    return null;
  }

  const parsed = razorpayServerEnvSchema.safeParse({
    RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || undefined,
  });

  if (!parsed.success) {
    return null;
  }

  if (parsed.data.RAZORPAY_KEY_SECRET.startsWith("replace_with_")) {
    return null;
  }

  const webhookSecret =
    parsed.data.RAZORPAY_WEBHOOK_SECRET &&
    !parsed.data.RAZORPAY_WEBHOOK_SECRET.startsWith("replace_with_")
      ? parsed.data.RAZORPAY_WEBHOOK_SECRET
      : null;

  return {
    keyId,
    keySecret: parsed.data.RAZORPAY_KEY_SECRET,
    webhookSecret,
  };
}

export function getRazorpayWebhookSecret(): string | null {
  const raw = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!raw || raw.startsWith("replace_with_") || raw.length < 8) {
    return null;
  }
  return raw;
}

const DEFAULT_SHIPROCKET_BASE_URL = "https://apiv2.shiprocket.in/v1/external";

const shiprocketServerEnvSchema = z.object({
  SHIPROCKET_API_EMAIL: z.string().trim().email(),
  SHIPROCKET_API_PASSWORD: z.string().trim().min(6),
  SHIPROCKET_WEBHOOK_SECRET: z.string().trim().min(8).optional(),
  SHIPROCKET_API_BASE_URL: z
    .string()
    .trim()
    .url()
    .default(DEFAULT_SHIPROCKET_BASE_URL),
  SHIPROCKET_PICKUP_LOCATION: z.string().trim().min(1).optional(),
  SHIPROCKET_DEFAULT_PACKAGE_WEIGHT_GRAMS: z.coerce
    .number()
    .int()
    .positive()
    .max(50000)
    .optional(),
  SHIPROCKET_DEFAULT_PACKAGE_LENGTH_CM: z.coerce
    .number()
    .positive()
    .max(200)
    .optional(),
  SHIPROCKET_DEFAULT_PACKAGE_BREADTH_CM: z.coerce
    .number()
    .positive()
    .max(200)
    .optional(),
  SHIPROCKET_DEFAULT_PACKAGE_HEIGHT_CM: z.coerce
    .number()
    .positive()
    .max(200)
    .optional(),
});

export interface ShiprocketPackageSpec {
  weightGrams: number;
  lengthCm: number;
  breadthCm: number;
  heightCm: number;
}

export interface ShiprocketServerEnv {
  apiBaseUrl: string;
  email: string;
  password: string;
  webhookSecret: string | null;
  pickupLocation: string | null;
  defaultPackage: ShiprocketPackageSpec | null;
}

export function getShiprocketServerEnv(): ShiprocketServerEnv | null {
  const parsed = shiprocketServerEnvSchema.safeParse({
    SHIPROCKET_API_EMAIL: process.env.SHIPROCKET_API_EMAIL,
    SHIPROCKET_API_PASSWORD: process.env.SHIPROCKET_API_PASSWORD,
    SHIPROCKET_WEBHOOK_SECRET:
      process.env.SHIPROCKET_WEBHOOK_SECRET || undefined,
    SHIPROCKET_API_BASE_URL:
      process.env.SHIPROCKET_API_BASE_URL || DEFAULT_SHIPROCKET_BASE_URL,
    SHIPROCKET_PICKUP_LOCATION:
      process.env.SHIPROCKET_PICKUP_LOCATION || undefined,
    SHIPROCKET_DEFAULT_PACKAGE_WEIGHT_GRAMS:
      process.env.SHIPROCKET_DEFAULT_PACKAGE_WEIGHT_GRAMS || undefined,
    SHIPROCKET_DEFAULT_PACKAGE_LENGTH_CM:
      process.env.SHIPROCKET_DEFAULT_PACKAGE_LENGTH_CM || undefined,
    SHIPROCKET_DEFAULT_PACKAGE_BREADTH_CM:
      process.env.SHIPROCKET_DEFAULT_PACKAGE_BREADTH_CM || undefined,
    SHIPROCKET_DEFAULT_PACKAGE_HEIGHT_CM:
      process.env.SHIPROCKET_DEFAULT_PACKAGE_HEIGHT_CM || undefined,
  });

  if (!parsed.success) {
    return null;
  }

  const data = parsed.data;
  if (
    data.SHIPROCKET_API_EMAIL.startsWith("replace_with_") ||
    data.SHIPROCKET_API_PASSWORD.startsWith("replace_with_")
  ) {
    return null;
  }

  const webhookSecret =
    data.SHIPROCKET_WEBHOOK_SECRET &&
    !data.SHIPROCKET_WEBHOOK_SECRET.startsWith("replace_with_")
      ? data.SHIPROCKET_WEBHOOK_SECRET
      : null;

  const pickupLocation =
    data.SHIPROCKET_PICKUP_LOCATION &&
    !data.SHIPROCKET_PICKUP_LOCATION.startsWith("replace_with_")
      ? data.SHIPROCKET_PICKUP_LOCATION
      : null;

  const hasFullDefaultPackage =
    data.SHIPROCKET_DEFAULT_PACKAGE_WEIGHT_GRAMS !== undefined &&
    data.SHIPROCKET_DEFAULT_PACKAGE_LENGTH_CM !== undefined &&
    data.SHIPROCKET_DEFAULT_PACKAGE_BREADTH_CM !== undefined &&
    data.SHIPROCKET_DEFAULT_PACKAGE_HEIGHT_CM !== undefined;

  return {
    apiBaseUrl: data.SHIPROCKET_API_BASE_URL.replace(/\/+$/, ""),
    email: data.SHIPROCKET_API_EMAIL,
    password: data.SHIPROCKET_API_PASSWORD,
    webhookSecret,
    pickupLocation,
    defaultPackage: hasFullDefaultPackage
      ? {
          weightGrams: data.SHIPROCKET_DEFAULT_PACKAGE_WEIGHT_GRAMS!,
          lengthCm: data.SHIPROCKET_DEFAULT_PACKAGE_LENGTH_CM!,
          breadthCm: data.SHIPROCKET_DEFAULT_PACKAGE_BREADTH_CM!,
          heightCm: data.SHIPROCKET_DEFAULT_PACKAGE_HEIGHT_CM!,
        }
      : null,
  };
}

export function getShiprocketWebhookSecret(): string | null {
  const raw = process.env.SHIPROCKET_WEBHOOK_SECRET?.trim();
  if (!raw || raw.startsWith("replace_with_") || raw.length < 8) {
    return null;
  }
  return raw;
}
