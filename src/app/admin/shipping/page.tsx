import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { AdminShippingWorkspace } from "@/components/admin/AdminShippingWorkspace";
import { requireAdminPageAccess } from "@/lib/admin/guards";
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

  if (access.staffRole === "catalog_manager") {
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
    <AdminShippingWorkspace
      canFulfill={canFulfill}
      initialOverview={overview}
    />
  );
}
