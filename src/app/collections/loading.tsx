import { CatalogSkeletons } from "@/components/catalog/CatalogSkeletons";

/**
 * Route-level skeleton for `/collections`.
 */
export default function CollectionsLoading() {
  return (
    <div className="thrisus-container" style={{ paddingBlock: "1.5rem" }}>
      <CatalogSkeletons />
    </div>
  );
}
