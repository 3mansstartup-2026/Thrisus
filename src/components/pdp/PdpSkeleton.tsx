/**
 * Zero-CLS streaming skeleton matching the 4:5 media gallery, product title,
 * variant swatches, and sticky bottom buy bar on /products/[slug].
 */
export function PdpSkeleton() {
  return (
    <div
      className="thrisus-pdp-skeleton"
      aria-busy="true"
      aria-label="Loading product details"
    >
      <div className="thrisus-pdp-skeleton__topbar" />
      <div className="thrisus-container thrisus-pdp-layout">
        <div className="thrisus-pdp-skeleton__media" />
        <div className="thrisus-pdp-skeleton__info">
          <div className="thrisus-pdp-skeleton__line thrisus-pdp-skeleton__line--short" />
          <div className="thrisus-pdp-skeleton__line thrisus-pdp-skeleton__line--title" />
          <div className="thrisus-pdp-skeleton__line thrisus-pdp-skeleton__line--wide" />
          <div className="thrisus-pdp-skeleton__pills" />
          <div className="thrisus-pdp-skeleton__buybar" />
        </div>
      </div>
    </div>
  );
}
