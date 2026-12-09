import "server-only";
import { getCloudinaryServerEnv } from "@/lib/env.server";
import {
  ALLOWED_IMAGE_FORMATS_STRING,
  computeCloudinarySignature,
  MAX_CLOUDINARY_IMAGE_BYTES,
  sanitizeUploadFolder,
  signUploadRequestSchema,
} from "./cloudinary-validation";

export class MediaSignerUnconfiguredError extends Error {
  constructor(
    message = "Cloudinary upload credentials are not configured in this environment."
  ) {
    super(message);
    this.name = "MediaSignerUnconfiguredError";
  }
}

export interface SignedCloudinaryUploadPayload {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  allowedFormats: string;
  maxBytes: number;
  signature: string;
  uploadUrl: string;
}

export async function createSignedCloudinaryUpload(
  rawBody: unknown
): Promise<SignedCloudinaryUploadPayload> {
  const input = signUploadRequestSchema.parse(rawBody);
  const env = getCloudinaryServerEnv();
  if (!env) {
    throw new MediaSignerUnconfiguredError();
  }

  const folderBase = sanitizeUploadFolder(env.uploadFolder);
  const folder = input.productId
    ? `${folderBase}/products/${input.productId}`
    : `${folderBase}/products`;
  const timestamp = Math.floor(Date.now() / 1000);

  const signature = await computeCloudinarySignature(
    {
      allowed_formats: ALLOWED_IMAGE_FORMATS_STRING,
      folder,
      timestamp,
    },
    env.apiSecret
  );

  return {
    cloudName: env.cloudName,
    apiKey: env.apiKey,
    timestamp,
    folder,
    allowedFormats: ALLOWED_IMAGE_FORMATS_STRING,
    maxBytes: MAX_CLOUDINARY_IMAGE_BYTES,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(
      env.cloudName
    )}/image/upload`,
  };
}
