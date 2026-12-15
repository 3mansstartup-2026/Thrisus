import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { AdminLogisticsWorkspace } from "@/components/admin/AdminLogisticsWorkspace";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { listAdminShippingOverview } from "@/lib/shipping/service";

export const dynamic = "force-dynamic";

export default async function AdminShippingPage() {
  const access = await requireAdminPageAccess("orders_read", "/admin/shipping");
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

  const overview = await listAdminShippingOverview();
  const canFulfill = hasAdminPermission(access.staffRole, "orders_fulfill");

  return (
    <AdminLogisticsWorkspace
      canFulfill={canFulfill}
      initialOverview={overview}
    />
  );
}
