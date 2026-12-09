import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { AdminOperationsWorkspace } from "@/components/admin/AdminOperationsWorkspace";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { UNRESOLVED_OPERATIONS_BLOCKERS } from "@/lib/admin/operations-rules";
import { getAdminOperationsOverview } from "@/lib/admin/operations-service";
import { hasAdminPermission } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export default async function AdminOperationsPage() {
  const access = await requireAdminPageAccess("catalog_read", "/admin/operations");
  if (access.status === "forbidden") {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="catalog_read"
      />
    );
  }

  const overview = await getAdminOperationsOverview(access.session).catch(() => ({
    variants: [],
    movements: [],
    promotions: [],
    reviews: [],
  }));

  return (
    <div className="thrisus-admin-stack">
      <div className="thrisus-account-header">
        <div>
          <h1>Catalog Operations</h1>
          <p className="auth-lead">
            Atomic inventory adjustments, capped promotions, review moderation, and CSV dry-run
            validation.
          </p>
        </div>
      </div>

      <AdminOperationsWorkspace
        canAdjustInventory={hasAdminPermission(access.staffRole, "inventory_adjust")}
        canManagePromotions={hasAdminPermission(access.staffRole, "promotions_write")}
        canModerateReviews={hasAdminPermission(access.staffRole, "reviews_moderate")}
        canDryRunCsv={hasAdminPermission(access.staffRole, "catalog_write")}
        initialVariants={overview.variants}
        initialMovements={overview.movements}
        initialPromotions={overview.promotions}
        initialReviews={overview.reviews}
        blockers={UNRESOLVED_OPERATIONS_BLOCKERS}
      />
    </div>
  );
}
