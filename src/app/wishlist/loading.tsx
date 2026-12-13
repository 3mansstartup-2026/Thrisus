/**
 * Route-level zero-CLS shimmer skeleton for `/wishlist`.
 */
export default function WishlistLoading() {
  return (
    <div
      className="thrisus-account-page thrisus-shimmer-scope"
      aria-busy="true"
      aria-label="Loading wishlist"
    >
      <div className="thrisus-shimmer-block thrisus-shimmer-block--header" />

      <div className="thrisus-wishlist-grid">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="thrisus-skeleton-card">
            <div className="thrisus-skeleton-card__media thrisus-shimmer-surface" />
            <div className="thrisus-skeleton-card__line thrisus-shimmer-surface" />
            <div className="thrisus-skeleton-card__line thrisus-skeleton-card__line--short thrisus-shimmer-surface" />
            <div className="thrisus-shimmer-block thrisus-shimmer-block--cta" />
          </div>
        ))}
      </div>
    </div>
  );
}
