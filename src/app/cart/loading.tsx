/**
 * Route-level zero-CLS shimmer skeleton for `/cart`.
 */
export default function CartLoading() {
  return (
    <div
      className="thrisus-checkout-page thrisus-shimmer-scope"
      aria-busy="true"
      aria-label="Loading shopping bag"
    >
      <div className="thrisus-shimmer-block thrisus-shimmer-block--header" />
      <div className="thrisus-shimmer-block thrisus-shimmer-block--ribbon" />

      <div className="thrisus-cart-list">
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className="thrisus-cart-item">
            <div className="thrisus-skeleton-card__line thrisus-skeleton-card__line--wide thrisus-shimmer-surface" />
            <div className="thrisus-skeleton-card__line thrisus-skeleton-card__line--short thrisus-shimmer-surface" />
            <div className="thrisus-shimmer-block thrisus-shimmer-block--cta" />
          </div>
        ))}
      </div>

      <div className="thrisus-shimmer-block thrisus-shimmer-block--summary" />
    </div>
  );
}
