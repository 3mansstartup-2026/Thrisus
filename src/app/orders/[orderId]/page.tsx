import type { Metadata } from "next";
import Link from "next/link";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { OrderConfirmationView } from "@/components/orders/OrderConfirmationView";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { getCartSnapshotForPage } from "@/lib/checkout/service";
import { getAuthorizedOrderById, OrderServiceError } from "@/lib/orders/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order Confirmation | THRISUS Royal Adornments",
  robots: { index: false, follow: false },
};

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const [session, cart] = await Promise.all([
    getCurrentSessionContext(),
    getCartSnapshotForPage().catch(() => null),
  ]);

  let order = null;
  let deniedCode: string | null = null;

  try {
    order = await getAuthorizedOrderById(orderId);
  } catch (err) {
    if (err instanceof OrderServiceError) {
      deniedCode = err.code;
    } else {
      deniedCode = "ORDER_NOT_FOUND";
    }
  }

  return (
    <StorefrontShell bagCount={cart?.totalQuantity ?? 0}>
      {order ? (
        <OrderConfirmationView
          initialOrder={order}
          isAuthenticated={Boolean(session)}
        />
      ) : (
        <div className="thrisus-checkout-page">
          <section className="auth-card" data-testid="order-access-denied">
            <h1 style={{ marginTop: 0 }}>
              {deniedCode === "UNAUTHENTICATED"
                ? "Sign in to view this order"
                : "Order unavailable"}
            </h1>
            <p className="auth-lead">
              {deniedCode === "UNAUTHENTICATED"
                ? "This order is linked to a customer account or protected checkout session."
                : "We could not find an order matching this link for your session."}
            </p>
            <div className="thrisus-order-actions">
              {deniedCode === "UNAUTHENTICATED" ? (
                <Link
                  href={`/auth/sign-in?next=${encodeURIComponent(`/orders/${orderId}`)}`}
                  className="smoke-action-link"
                >
                  Sign in to Continue
                </Link>
              ) : null}
              <Link href="/collections" className="smoke-action-link">
                Browse Collections
              </Link>
            </div>
          </section>
        </div>
      )}
    </StorefrontShell>
  );
}
