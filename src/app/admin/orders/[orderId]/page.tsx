import Link from "next/link";
import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { AdminOrderDetailWorkspace } from "@/components/admin/AdminOrderDetailWorkspace";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";
import {
  AdminOrderOperationsError,
  getAdminOrderDetailForStaff,
} from "@/lib/admin/order-operations-service";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const access = await requireAdminPageAccess(
    "orders_read",
    `/admin/orders/${orderId}`
  );
  if (access.status === "forbidden") {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="orders_read"
      />
    );
  }

  if (!canRoleAccessAdminOrders(access.staffRole)) {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="orders_fulfill"
      />
    );
  }

  let order = null;
  let errorMessage: string | null = null;

  try {
    order = await getAdminOrderDetailForStaff({
      session: access.session,
      orderId,
    });
  } catch (err) {
    errorMessage =
      err instanceof AdminOrderOperationsError
        ? err.message
        : "Order not found or unavailable.";
  }

  if (!order) {
    return (
      <div className="thrisus-admin-stack">
        <section className="auth-card thrisus-admin-card" data-testid="admin-order-not-found">
          <h1 style={{ marginTop: 0 }}>Order Unavailable</h1>
          <p className="auth-lead">
            {errorMessage ?? "Order not found or unavailable."}
          </p>
          <Link href="/admin/orders" className="smoke-action-link">
            Return to Order Lookup
          </Link>
        </section>
      </div>
    );
  }

  return (
    <AdminOrderDetailWorkspace
      initialOrder={order}
      staffRole={access.staffRole}
    />
  );
}
