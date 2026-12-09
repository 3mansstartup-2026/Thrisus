import Link from "next/link";
import { listAuditEventsForStaff } from "@/lib/admin/audit";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import {
  getAllowedPermissions,
  hasAdminPermission,
  ROLE_LABELS,
} from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const access = await requireAdminPageAccess("admin_access", "/admin");
  const { session, staffRole } = access;
  const permissions = getAllowedPermissions(staffRole);
  const recentEvents = await listAuditEventsForStaff(5).catch(() => []);

  return (
    <div className="thrisus-admin-stack">
      <div className="thrisus-account-header">
        <div>
          <h1>Operations Dashboard</h1>
          <p className="auth-lead">
            Signed in as <strong>{session.profile?.display_name ?? "Staff"}</strong>{" "}
            ({ROLE_LABELS[staffRole]}).
          </p>
        </div>
      </div>

      <p className="auth-alert auth-alert-success" role="status">
        Role permissions follow the THRISUS baseline matrix (§6A) and require final
        client confirmation before production go-live.
      </p>

      <section className="thrisus-admin-cards" aria-label="Quick operations">
        <article className="auth-card thrisus-admin-card">
          <h2>Monitoring &amp; Alerts</h2>
          <p className="auth-lead">
            {access.staffRole === "catalog_manager"
              ? "Low/zero-stock variant alerts and integration readiness flags."
              : "Operational alerts, provider webhook failures, stale-order reconciliation, and runbooks."}
          </p>
          <Link href="/admin/monitoring" className="smoke-action-link">
            Open Monitoring
          </Link>
        </article>

        {hasAdminPermission(access.staffRole, "orders_read") &&
        access.staffRole !== "catalog_manager" ? (
          <article className="auth-card thrisus-admin-card">
            <h2>Order Lookup</h2>
            <p className="auth-lead">
              Phone-friendly order search and urgent support triage shell. Full order
              lifecycle CRUD activates in T3.4.
            </p>
            <Link href="/admin/orders" className="smoke-action-link">
              Open Order Lookup
            </Link>
          </article>
        ) : null}

        {hasAdminPermission(access.staffRole, "orders_read") &&
        access.staffRole !== "catalog_manager" ? (
          <article className="auth-card thrisus-admin-card">
            <h2>Shiprocket Fulfilment</h2>
            <p className="auth-lead">
              Dispatch eligible prepaid and COD orders, review AWB assignment, and
              reconcile delivery exceptions or COD mismatches.
            </p>
            <Link href="/admin/shipping" className="smoke-action-link">
              Open Shiprocket Fulfilment
            </Link>
          </article>
        ) : null}

        <article className="auth-card thrisus-admin-card">
          <h2>Catalog Operations</h2>
          <p className="auth-lead">
            {hasAdminPermission(staffRole, "catalog_write")
              ? "Catalog read/write access enabled for upcoming T2.3 CRUD."
              : "Read-only catalog visibility for your staff role."}
          </p>
          <Link href="/admin/catalog" className="smoke-action-link">
            Open Catalog Ops
          </Link>
        </article>

        <article className="auth-card thrisus-admin-card">
          <h2>Audit Trail</h2>
          <p className="auth-lead">
            {hasAdminPermission(staffRole, "audit_read_all")
              ? "Owner view: inspecting all staff audit entries (PII redacted)."
              : "Scoped view: inspecting your own recorded audit entries."}
          </p>
          <Link href="/admin/audit" className="smoke-action-link">
            Inspect Audit Log
          </Link>
        </article>

        {hasAdminPermission(staffRole, "manage_staff") ? (
          <article className="auth-card thrisus-admin-card">
            <h2>Staff Access</h2>
            <p className="auth-lead">
              Owner-only provisioning for Owner, Catalog Manager, Fulfillment, and
              Support memberships.
            </p>
            <Link href="/admin/staff" className="smoke-action-link">
              Manage Staff Roles
            </Link>
          </article>
        ) : null}
      </section>

      <section className="auth-card thrisus-admin-card" aria-labelledby="capabilities-heading">
        <h2 id="capabilities-heading">Active Role Capabilities</h2>
        <ul className="thrisus-admin-pill-list">
          {permissions.map((perm) => (
            <li key={perm} className="smoke-badge">
              {perm}
            </li>
          ))}
        </ul>
      </section>

      <section className="auth-card thrisus-admin-card" aria-labelledby="recent-audit-heading">
        <h2 id="recent-audit-heading">Recent Audit Events ({recentEvents.length})</h2>
        {recentEvents.length === 0 ? (
          <p className="auth-lead" style={{ marginBottom: 0 }}>
            No audit events recorded yet.
          </p>
        ) : (
          <ul className="thrisus-admin-audit-list">
            {recentEvents.map((event) => (
              <li key={event.id} className="thrisus-admin-audit-item">
                <strong>{event.action}</strong> on <code>{event.targetType}</code>{" "}
                ({event.actorRole ?? "unknown"})
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
