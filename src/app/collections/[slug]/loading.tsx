import { CatalogSkeletons } from "@/components/catalog/CatalogSkeletons";

/**
 * Route-level skeleton for `/collections/[slug]`.
 */
export default function CategoryCollectionLoading() {
  return (
    <div className="thrisus-container" style={{ paddingBlock: "1.5rem" }}>
      <CatalogSkeletons />
    </div>
  );
}
