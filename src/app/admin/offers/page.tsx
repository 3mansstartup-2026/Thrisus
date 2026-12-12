import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { AdminOffersWorkspace } from "@/components/admin/AdminOffersWorkspace";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { listAdminCouponsAndStats } from "@/lib/offers/coupon-service";

export const dynamic = "force-dynamic";

export default async function AdminOffersPage() {
  const access = await requireAdminPageAccess("catalog_read", "/admin/offers");
  if (access.status === "forbidden") {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="catalog_read"
      />
    );
  }

  const data = await listAdminCouponsAndStats();

  return (
    <AdminOffersWorkspace
      initialCoupons={data.coupons}
      initialStats={data.stats}
      isPreviewMode={data.isPreviewMode}
      canWrite={hasAdminPermission(access.staffRole, "catalog_write")}
    />
  );
}
