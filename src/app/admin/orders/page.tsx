import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { AdminOrdersWorkspace } from "@/components/admin/AdminOrdersWorkspace";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";
import { listAdminOrdersForStaff } from "@/lib/admin/order-operations-service";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const access = await requireAdminPageAccess("orders_read", "/admin/orders");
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

  const sp = await searchParams;
  const rawQuery: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === "string" && v.trim() !== "") {
      rawQuery[k] = v;
    }
  }

  const initialResult = await listAdminOrdersForStaff({
    session: access.session,
    rawQuery,
  });

  return (
    <AdminOrdersWorkspace
      initialResult={initialResult}
      staffRole={access.staffRole}
    />
  );
}
