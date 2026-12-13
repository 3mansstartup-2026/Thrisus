import { z } from "zod";

export const MAX_CLOUDINARY_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_CLOUDINARY_VIDEO_BYTES = 30 * 1024 * 1024; // 30 MB

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export const ALLOWED_IMAGE_FORMATS = [
  "jpg",
  "jpeg",
  "png",
  "webp",
  "avif",
] as const;

export const ALLOWED_IMAGE_FORMATS_STRING = ALLOWED_IMAGE_FORMATS.join(",");

export const ALLOWED_VIDEO_MIME_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
] as const;

export const ALLOWED_VIDEO_FORMATS = ["mp4", "mov", "webm"] as const;

export const ALLOWED_VIDEO_FORMATS_STRING = ALLOWED_VIDEO_FORMATS.join(",");

const FOLDER_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9/_-]{1,80}$/;

export function sanitizeUploadFolder(rawFolder: string): string {
  const trimmed = rawFolder.trim().replace(/^\/+|\/+$/g, "");
  if (!FOLDER_REGEX.test(trimmed) || trimmed.includes("..")) {
    throw new Error("Invalid Cloudinary upload folder configuration.");
  }
  return trimmed;
}

export const signUploadRequestSchema = z
  .object({
    resourceType: z.enum(["image", "video"]).optional().default("image"),
    filename: z
      .string()
      .trim()
      .min(3, "Filename is required.")
      .max(160, "Filename is too long.")
      .refine((val) => {
        return !val.includes("..") && !val.includes("/") && !val.includes("\\");
      }, "Invalid filename path."),
    mimeType: z.string().trim().min(3, "MIME type is required."),
    sizeBytes: z
      .number()
      .int()
      .min(1, "File cannot be empty.")
      .max(MAX_CLOUDINARY_VIDEO_BYTES, "File exceeds maximum allowed size (30 MB)."),
    productId: z.string().uuid().optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    const ext = val.filename.split(".").pop()?.toLowerCase() ?? "";
    if (val.resourceType === "video") {
      if (!(ALLOWED_VIDEO_FORMATS as readonly string[]).includes(ext)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["filename"],
          message: "Only mp4, mov, and webm video files are allowed.",
        });
      }
      if (!(ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(val.mimeType)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["mimeType"],
          message: "Unsupported video MIME type. Use MP4, MOV, or WebM.",
        });
      }
      if (val.sizeBytes > MAX_CLOUDINARY_VIDEO_BYTES) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["sizeBytes"],
          message: "Video file must be 30 MB or smaller.",
        });
      }
      return;
    }

    if (!(ALLOWED_IMAGE_FORMATS as readonly string[]).includes(ext)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["filename"],
        message: "Only jpg, jpeg, png, webp, and avif image files are allowed.",
      });
    }
    if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(val.mimeType)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mimeType"],
        message: "Unsupported image MIME type. Use JPEG, PNG, WebP, or AVIF.",
      });
    }
    if (val.sizeBytes > MAX_CLOUDINARY_IMAGE_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sizeBytes"],
        message: "Image file must be 10 MB or smaller.",
      });
    }
  });

export type SignUploadRequestInput = z.infer<typeof signUploadRequestSchema>;

/**
 * Computes Cloudinary SHA-1 upload signature using Web Crypto (Workers-compatible).
 * Only server-controlled parameters are signed; client cannot override folder/formats.
 */
export async function computeCloudinarySignature(
  paramsToSign: Record<string, string | number>,
  apiSecret: string
): Promise<string> {
  const serialized = Object.keys(paramsToSign)
    .sort()
    .map((key) => `${key}=${paramsToSign[key]}`)
    .join("&");

  const data = new TextEncoder().encode(`${serialized}${apiSecret}`);
  const hashBuffer = await crypto.subtle.digest("SHA-1", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function validateReturnedCloudinaryAsset(input: {
  cloudinaryPublicId: string;
  secureUrl: string;
  width?: number | null;
  height?: number | null;
  bytes?: number | null;
  expectedFolderPrefix?: string;
  expectedCloudName?: string;
}): { ok: true } | { ok: false; reason: string } {
  const publicId = input.cloudinaryPublicId.trim();
  if (
    publicId.length < 3 ||
    publicId.length > 200 ||
    publicId.includes("..") ||
    !/^[a-zA-Z0-9/_-]+$/.test(publicId)
  ) {
    return { ok: false, reason: "Invalid Cloudinary public_id format." };
  }

  if (
    input.expectedFolderPrefix &&
    !publicId.startsWith(`${input.expectedFolderPrefix}/`)
  ) {
    return {
      ok: false,
      reason: `Asset public_id must stay inside ${input.expectedFolderPrefix}/.`,
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(input.secureUrl);
  } catch {
    return { ok: false, reason: "Invalid image URL." };
  }

  if (parsedUrl.protocol !== "https:" || parsedUrl.hostname !== "res.cloudinary.com") {
    return {
      ok: false,
      reason: "Only HTTPS res.cloudinary.com delivery URLs are permitted.",
    };
  }

  if (input.expectedCloudName) {
    const firstSegment = parsedUrl.pathname.split("/").filter(Boolean)[0];
    if (firstSegment !== input.expectedCloudName) {
      return {
        ok: false,
        reason: "Cloudinary asset URL does not match configured cloud name.",
      };
    }
  }

  if (
    input.bytes !== undefined &&
    input.bytes !== null &&
    (input.bytes <= 0 || input.bytes > MAX_CLOUDINARY_IMAGE_BYTES)
  ) {
    return { ok: false, reason: "Uploaded asset size exceeds 10 MB limit." };
  }

  if (
    (input.width !== undefined && input.width !== null && input.width <= 0) ||
    (input.height !== undefined && input.height !== null && input.height <= 0)
  ) {
    return { ok: false, reason: "Image dimensions must be positive integers." };
  }

  return { ok: true };
}
