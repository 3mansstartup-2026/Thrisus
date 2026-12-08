import Link from "next/link";
import { AccountNav } from "@/components/account/AccountNav";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { requireUser } from "@/lib/auth/session";
import { getCustomerWishlistProductIds } from "@/lib/customer/service";
import type { CustomerOrderSummaryDTO } from "@/lib/customer/types";

export const dynamic = "force-dynamic";

export default async function AccountOrdersPage() {
  const session = await requireUser("/account/orders");
  const wishlistIds = await getCustomerWishlistProductIds(session.user.id).catch(
    () => []
  );

  // Orders are introduced in Phase 3 (T3.2). Render an honest empty shell until orders exist.
  const orders: CustomerOrderSummaryDTO[] = [];

  return (
    <StorefrontShell wishlistCount={wishlistIds.length}>
      <div className="thrisus-account-page">
        <div className="thrisus-account-header">
          <div>
            <h1>Order History</h1>
            <p className="auth-lead">
              View confirmed orders and delivery updates once checkout is live.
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
        ) : null}
      </div>
    </StorefrontShell>
  );
}
