import "server-only";
import { getCloudinaryServerEnv } from "@/lib/env.server";
import {
  ALLOWED_IMAGE_FORMATS_STRING,
  ALLOWED_VIDEO_FORMATS_STRING,
  computeCloudinarySignature,
  MAX_CLOUDINARY_IMAGE_BYTES,
  MAX_CLOUDINARY_VIDEO_BYTES,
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
  resourceType: "image" | "video";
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

  const isVideo = input.resourceType === "video";
  const folderBase = sanitizeUploadFolder(env.uploadFolder);
  const sectionFolder = isVideo ? "reels" : "products";
  const folder = input.productId
    ? `${folderBase}/${sectionFolder}/${input.productId}`
    : `${folderBase}/${sectionFolder}`;
  const allowedFormats = isVideo
    ? ALLOWED_VIDEO_FORMATS_STRING
    : ALLOWED_IMAGE_FORMATS_STRING;
  const maxBytes = isVideo
    ? MAX_CLOUDINARY_VIDEO_BYTES
    : MAX_CLOUDINARY_IMAGE_BYTES;
  const timestamp = Math.floor(Date.now() / 1000);

  const signature = await computeCloudinarySignature(
    {
      allowed_formats: allowedFormats,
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
    resourceType: input.resourceType,
    allowedFormats,
    maxBytes,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(
      env.cloudName
    )}/${input.resourceType}/upload`,
  };
}
