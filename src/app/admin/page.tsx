import Link from "next/link";
import { AdminOverviewView } from "@/components/admin/AdminOverviewView";
import { getAdminOverviewSnapshot } from "@/lib/admin/command-center-service";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const access = await requireAdminPageAccess("admin_access", "/admin");
  const snapshot = await getAdminOverviewSnapshot(access.session);
  const displayName =
    access.session.profile?.display_name ?? access.session.user.email ?? "Staff";

  const orderLookupCta =
    hasAdminPermission(access.staffRole, "orders_read") &&
    access.staffRole !== "catalog_manager" ? (
      <Link href="/admin/orders" className="thrisus-cmd-primary-btn">
        Order Lookup
      </Link>
    ) : null;

  return (
    <AdminOverviewView
      snapshot={snapshot}
      staffRole={access.staffRole}
      displayName={displayName}
      headerAction={orderLookupCta}
    />
  );
}
