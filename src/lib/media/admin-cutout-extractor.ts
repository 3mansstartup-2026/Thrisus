export interface AdminCutoutProgress {
  percent: number;
  stage: string;
}

/**
 * Browser-only AI jewelry background remover.
 * Dynamically imports `@imgly/background-removal` so SSR and Cloudflare Worker
 * server bundles never include ONNX/WASM runtime dependencies.
 */
export async function extractAdminJewelryCutoutFile(params: {
  imageUrl: string;
  filenameBase: string;
  onProgress?: (progress: AdminCutoutProgress) => void;
}): Promise<File> {
  if (typeof window === "undefined") {
    throw new Error("Cutout extraction is only supported in the browser.");
  }

  params.onProgress?.({ percent: 8, stage: "Loading AI cutout engine..." });

  const { removeBackground } = await import("@imgly/background-removal");

  const pngBlob = await removeBackground(params.imageUrl, {
    model: "isnet_fp16",
    output: { format: "image/png" },
    progress: (key: string, current: number, total: number) => {
      if (total > 0) {
        const pct = Math.max(10, Math.min(95, Math.round((current / total) * 100)));
        const stage = key.includes("fetch")
          ? "Downloading cutout model..."
          : "Isolating jewelry from backdrop...";
        params.onProgress?.({ percent: pct, stage });
      }
    },
  });

  params.onProgress?.({ percent: 100, stage: "Transparent PNG ready" });
  const safeBase =
    params.filenameBase.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-|-$/g, "") ||
    "jewelry";
  return new File([pngBlob], `${safeBase}-cutout.png`, { type: "image/png" });
}
