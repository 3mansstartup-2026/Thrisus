import { AdminCustomerCareWorkspace } from "@/components/admin/AdminCustomerCareWorkspace";
import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { listAdminCustomersAndTickets } from "@/lib/admin/crm-service";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const access = await requireAdminPageAccess(
    "orders_read",
    "/admin/customers"
  );
  if (
    access.status === "forbidden" ||
    !canRoleAccessAdminOrders(access.staffRole)
  ) {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="orders_read"
      />
    );
  }

  const data = await listAdminCustomersAndTickets(access.session);

  return (
    <AdminCustomerCareWorkspace
      initialCustomers={data.customers}
      initialTickets={data.tickets}
      isPreviewMode={data.isPreviewMode}
    />
  );
}
