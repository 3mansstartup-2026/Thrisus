import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export default async function AdminCatalogOpsPage() {
  const access = await requireAdminPageAccess("catalog_read", "/admin/catalog");
  if (access.status === "forbidden") {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="catalog_read"
      />
    );
  }

  const canWriteCatalog = hasAdminPermission(access.staffRole, "catalog_write");
  const canAdjustStock = hasAdminPermission(
    access.staffRole,
    "inventory_adjust"
  );

  return (
    <div className="thrisus-admin-stack">
      <div className="thrisus-account-header">
        <div>
          <h1>Catalog Operations</h1>
          <p className="auth-lead">
            Admin catalog CRUD and inventory adjustments are scheduled for T2.3 and
            T2.4. This shell verifies role gating before mutations are enabled.
          </p>
        </div>
      </div>

      <section className="auth-card thrisus-admin-card" aria-labelledby="catalog-role-heading">
        <h2 id="catalog-role-heading">Your Catalog &amp; Stock Permissions</h2>
        <ul className="thrisus-admin-audit-list">
          <li>
            Catalog Read: <strong>Allowed</strong>
          </li>
          <li>
            Product / Category / Variant CRUD:{" "}
            <strong>{canWriteCatalog ? "Allowed" : "Read-only"}</strong>
          </li>
          <li>
            Stock Adjustment (with reason):{" "}
            <strong>{canAdjustStock ? "Allowed" : "Denied"}</strong>
          </li>
        </ul>
      </section>
    </div>
  );
}
