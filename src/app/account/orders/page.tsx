import Link from "next/link";
import { AccountNav } from "@/components/account/AccountNav";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { requireUser } from "@/lib/auth/session";
import {
  getCustomerWishlistProductIds,
  listCustomerOrders,
} from "@/lib/customer/service";
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
} from "@/lib/orders/state-machine";
import { getShipmentStatusMeta } from "@/lib/shipping/state-machine";

export const dynamic = "force-dynamic";

export default async function AccountOrdersPage() {
  const session = await requireUser("/account/orders");
  const [wishlistIds, orders] = await Promise.all([
    getCustomerWishlistProductIds(session.user.id).catch(() => []),
    listCustomerOrders(session.user.id).catch(() => []),
  ]);

  return (
    <StorefrontShell wishlistCount={wishlistIds.length}>
      <div className="thrisus-account-page">
        <div className="thrisus-account-header">
          <div>
            <h1>Order History</h1>
            <p className="auth-lead">
              View your confirmed THRISUS orders, payment verification state, and delivery address snapshots.
            </p>
          </div>
          <span className="smoke-badge" data-testid="account-role-badge">
            {session.staffRole ? `Staff: ${session.staffRole}` : "Customer"}
          </span>
        </div>

        <AccountNav />

        {orders.length === 0 ? (
          <section className="auth-card" aria-labelledby="empty-orders-heading">
            <h2 id="empty-orders-heading">No orders yet</h2>
            <p className="auth-lead">
              You have not placed any orders with THRISUS yet. Explore our
              collections to save pieces to your wishlist.
            </p>
            <Link href="/collections" className="smoke-action-link">
              Browse Collections
            </Link>
          </section>
        ) : (
          <ul className="thrisus-cart-list" data-testid="account-orders-list">
            {orders.map((order) => {
              const orderMeta = ORDER_STATUS_META[order.status];
              const payMeta = PAYMENT_STATUS_META[order.paymentStatus];
              return (
                <li
                  key={order.id}
                  className="auth-card thrisus-order-card"
                  data-testid={`account-order-${order.orderNumber}`}
                >
                  <div className="thrisus-account-card__head">
                    <div>
                      <strong className="thrisus-order-number">
                        {order.orderNumber}
                      </strong>
                      <p className="thrisus-address-card__lines">
                        Placed{" "}
                        {new Date(order.createdAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}{" "}
                        • {order.itemCount} item(s) •{" "}
                        {order.paymentMethod === "cod"
                          ? "Cash on Delivery"
                          : "Razorpay Prepaid"}
                      </p>
                    </div>
                    <strong className="thrisus-tabular">
                      {formatInrFromPaise(order.totalPaise)}
                    </strong>
                  </div>

                  <div className="thrisus-order-badges">
                    <span
                      className={`thrisus-status-badge thrisus-status-badge--${orderMeta.tone}`}
                    >
                      Order: {orderMeta.label}
                    </span>
                    <span
                      className={`thrisus-status-badge thrisus-status-badge--${payMeta.tone}`}
                    >
                      Payment: {payMeta.label}
                    </span>
                    {order.shipmentStatus ? (
                      <span
                        className={`thrisus-status-badge thrisus-status-badge--${
                          getShipmentStatusMeta(order.shipmentStatus).tone
                        }`}
                      >
                        Shipping: {getShipmentStatusMeta(order.shipmentStatus).label}
                      </span>
                    ) : null}
                  </div>

                  {order.awbNumber ? (
                    <p className="thrisus-address-card__lines" style={{ margin: 0 }}>
                      Courier: {order.courierName ?? "Assigned"} · AWB{" "}
                      <code>{order.awbNumber}</code>
                    </p>
                  ) : null}

                  <Link
                    href={`/orders/${encodeURIComponent(order.id)}`}
                    className="smoke-action-link"
                    style={{ width: "fit-content" }}
                  >
                    View Order &amp; Track
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </StorefrontShell>
  );
}
