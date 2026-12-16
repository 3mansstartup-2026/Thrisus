export function partitionProductImages<T extends { role?: string | null }>(
  rows: readonly T[]
): { galleryImages: T[]; cutoutImage: T | null } {
  const galleryImages: T[] = [];
  let cutoutImage: T | null = null;

  for (const row of rows) {
    if (row.role === "cutout") {
      if (!cutoutImage) {
        cutoutImage = row;
      }
    } else {
      galleryImages.push(row);
    }
  }

  return { galleryImages, cutoutImage };
}

export function resolveTryOnCutoutSource(params: {
  cutoutImageUrl?: string | null;
  productImageUrl: string;
}): { sourceUrl: string; isPreExtracted: boolean } {
  const trimmed = params.cutoutImageUrl?.trim();
  if (trimmed) {
    return { sourceUrl: trimmed, isPreExtracted: true };
  }
  return { sourceUrl: params.productImageUrl, isPreExtracted: false };
}
