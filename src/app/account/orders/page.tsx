import { RoyalOrdersView } from "@/components/account/RoyalOrdersView";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { requireUser } from "@/lib/auth/session";
import {
  getCustomerWishlistProductIds,
  listCustomerOrders,
} from "@/lib/customer/service";
import { getAuthorizedOrderById } from "@/lib/orders/service";
import type { OrderDTO } from "@/lib/orders/types";

export const dynamic = "force-dynamic";

export default async function AccountOrdersPage() {
  const session = await requireUser("/account/orders");
  const [wishlistIds, orders] = await Promise.all([
    getCustomerWishlistProductIds(session.user.id).catch(() => []),
    listCustomerOrders(session.user.id).catch(() => []),
  ]);

  const detailEntries = await Promise.all(
    orders.slice(0, 10).map(async (order) => {
      const detail = await getAuthorizedOrderById(order.id).catch(() => null);
      return detail ? ([order.id, detail] as const) : null;
    })
  );

  const orderDetailsById: Record<string, OrderDTO> = {};
  for (const entry of detailEntries) {
    if (entry) {
      orderDetailsById[entry[0]] = entry[1];
    }
  }

  return (
    <StorefrontShell wishlistCount={wishlistIds.length}>
      <RoyalOrdersView
        orders={orders}
        orderDetailsById={orderDetailsById}
        roleLabel={session.staffRole ? `Staff: ${session.staffRole}` : "Customer"}
        userEmail={session.user.email ?? null}
      />
    </StorefrontShell>
  );
}
