/**
 * Route-level zero-CLS shimmer skeleton for `/checkout`.
 */
export default function CheckoutLoading() {
  return (
    <div
      className="thrisus-checkout-page thrisus-shimmer-scope"
      aria-busy="true"
      aria-label="Loading checkout"
    >
      <div className="thrisus-shimmer-block thrisus-shimmer-block--header" />
      <div className="thrisus-shimmer-block thrisus-shimmer-block--pills" />
      <div className="thrisus-shimmer-block thrisus-shimmer-block--summary" />
      <div className="thrisus-shimmer-block thrisus-shimmer-block--summary" />
    </div>
  );
}
