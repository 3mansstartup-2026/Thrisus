import { PdpSkeleton } from "@/components/pdp/PdpSkeleton";

/**
 * Route-level streaming loading UI for `/products/[slug]`.
 */
export default function ProductDetailLoading() {
  return <PdpSkeleton />;
}
