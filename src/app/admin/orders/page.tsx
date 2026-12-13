import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { AdminOrdersWorkspace } from "@/components/admin/AdminOrdersWorkspace";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import {
  canRoleAccessAdminOrders,
  type AdminOrderListResultDTO,
} from "@/lib/admin/order-operations-schemas";
import {
  AdminOrderOperationsError,
  listAdminOrdersForStaff,
} from "@/lib/admin/order-operations-service";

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

  let initialResult: AdminOrderListResultDTO = {
    isPreviewMode: false,
    page: 1,
    pageSize: 20,
    totalCount: 0,
    totalPages: 0,
    orders: [],
  };
  let initialError: string | null = null;

  try {
    initialResult = await listAdminOrdersForStaff({
      session: access.session,
      rawQuery,
    });
  } catch (err) {
    initialError =
      err instanceof AdminOrderOperationsError
        ? err.message
        : "Unable to load live orders right now. Verify Supabase service credentials or retry.";
  }

  return (
    <AdminOrdersWorkspace
      initialResult={initialResult}
      staffRole={access.staffRole}
      initialError={initialError}
    />
  );
}
