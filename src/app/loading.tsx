import { HomeCatalogSkeleton } from "@/components/home/HomeSkeletons";

/**
 * Route-level loading UI for the THRISUS home page streaming state.
 * Renders skeletons directly without duplicating StorefrontShell landmarks.
 */
export default function HomeLoading() {
  return (
    <div className="thrisus-container" style={{ paddingBlock: "2rem" }}>
      <HomeCatalogSkeleton />
    </div>
  );
}
