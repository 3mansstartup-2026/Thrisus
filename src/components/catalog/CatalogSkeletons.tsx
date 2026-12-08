/**
 * Loading skeleton placeholders matching the sticky filter/sort bar and
 * 2/3/4-column 4:5 portrait catalog product grid to prevent CLS.
 */
export function CatalogSkeletons() {
  return (
    <div
      className="thrisus-plp-skeleton"
      aria-busy="true"
      aria-label="Loading catalog pieces"
    >
      <div className="thrisus-plp-skeleton__header" />
      <div className="thrisus-plp-skeleton__bar" />
      <div className="thrisus-plp-grid">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="thrisus-skeleton-card">
            <div className="thrisus-skeleton-card__media" />
            <div className="thrisus-skeleton-card__line thrisus-skeleton-card__line--wide" />
            <div className="thrisus-skeleton-card__line thrisus-skeleton-card__line--short" />
          </div>
        ))}
      </div>
    </div>
  );
}
