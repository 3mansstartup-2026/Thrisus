/**
 * Filters out any legacy DB `cutout` image rows so they never leak into
 * customer-facing storefront product galleries or hero images.
 */
export function filterStorefrontGalleryImages<T extends { role?: string | null }>(
  rows: readonly T[]
): T[] {
  return rows.filter((row) => row.role !== "cutout");
}
