/**
 * Loading skeleton placeholders matching the mobile-first category arch scroller
 * and 4:5 portrait product grid to prevent layout shift (CLS) while streaming.
 */
export function HomeCatalogSkeleton() {
  return (
    <div className="thrisus-skeleton-stack" aria-busy="true" aria-label="Loading catalog">
      <div className="thrisus-skeleton-row">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="thrisus-skeleton-arch" />
        ))}
      </div>

      <div className="thrisus-product-grid">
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
