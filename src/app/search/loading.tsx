import { CatalogSkeletons } from "@/components/catalog/CatalogSkeletons";

/**
 * Route-level skeleton for `/search`.
 */
export default function SearchLoading() {
  return (
    <div className="thrisus-container" style={{ paddingBlock: "1.5rem" }}>
      <CatalogSkeletons />
    </div>
  );
}
