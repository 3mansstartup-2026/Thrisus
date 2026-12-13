export interface CloudinaryUploadResult {
  publicId: string;
  secureUrl: string;
  width: number | null;
  height: number | null;
  bytes: number;
}

export async function uploadFileToCloudinary(params: {
  file: File;
  resourceType: "image" | "video";
  productId?: string;
}): Promise<CloudinaryUploadResult> {
  const { file, resourceType, productId } = params;

  const signRes = await fetch("/api/media/sign-upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      resourceType,
      filename: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      ...(productId ? { productId } : {}),
    }),
  });

  const signRaw: unknown = await signRes.json();
  const signJson = signRaw as {
    ok?: boolean;
    upload?: {
      apiKey: string;
      timestamp: number;
      folder: string;
      allowedFormats: string;
      signature: string;
      uploadUrl: string;
    };
    error?: { message?: string };
  };

  if (!signRes.ok || !signJson.ok || !signJson.upload) {
    throw new Error(signJson.error?.message ?? "Unable to sign Cloudinary upload.");
  }

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", signJson.upload.apiKey);
  form.append("timestamp", String(signJson.upload.timestamp));
  form.append("folder", signJson.upload.folder);
  form.append("allowed_formats", signJson.upload.allowedFormats);
  form.append("signature", signJson.upload.signature);

  const uploadRes = await fetch(signJson.upload.uploadUrl, {
    method: "POST",
    body: form,
  });
  if (!uploadRes.ok) {
    throw new Error(`Cloudinary ${resourceType} upload failed.`);
  }

  const uploadedRaw: unknown = await uploadRes.json();
  const uploaded = uploadedRaw as {
    public_id: string;
    secure_url: string;
    width?: number;
    height?: number;
    bytes?: number;
  };

  return {
    publicId: uploaded.public_id,
    secureUrl: uploaded.secure_url,
    width: uploaded.width ?? null,
    height: uploaded.height ?? null,
    bytes: uploaded.bytes ?? file.size,
  };
}
