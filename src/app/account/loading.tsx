/**
 * Route-level zero-CLS shimmer skeleton for `/account`.
 */
export default function AccountLoading() {
  return (
    <div
      className="thrisus-account-page thrisus-shimmer-scope"
      aria-busy="true"
      aria-label="Loading profile"
    >
      <div className="thrisus-profile-shell">
        <div className="thrisus-shimmer-block thrisus-shimmer-block--topbar" />
        <div className="thrisus-shimmer-block thrisus-shimmer-block--profile-card" />
        <div className="thrisus-shimmer-block thrisus-shimmer-block--menu-card" />
      </div>
    </div>
  );
}
