import Link from "next/link";
import { listAuditEventsForStaff } from "@/lib/admin/audit";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { hasAdminPermission, ROLE_LABELS } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const access = await requireAdminPageAccess("admin_access", "/admin/settings");
  const events = await listAuditEventsForStaff(10).catch(() => []);

  return (
    <div className="thrisus-cmd-overview">
      <div className="thrisus-cmd-page-head">
        <div>
          <p className="thrisus-cmd-eyebrow">System Governance</p>
          <h1>Audit &amp; System Health</h1>
          <p className="thrisus-cmd-subtitle">
            Role: <strong>{ROLE_LABELS[access.staffRole]}</strong>. Access monitoring,
            audit trails, Shiprocket exceptions, and staff permissions.
          </p>
        </div>
      </div>

      <section className="thrisus-cmd-kpi-grid">
        <article className="thrisus-cmd-kpi-card">
          <span className="thrisus-cmd-kpi-label">Monitoring &amp; Alerts</span>
          <p className="thrisus-cmd-kpi-meta">
            Webhook health, stale order alerts &amp; runbooks.
          </p>
          <Link href="/admin/monitoring" className="thrisus-cmd-outline-btn">
            Open Monitoring ↗
          </Link>
        </article>

        <article className="thrisus-cmd-kpi-card">
          <span className="thrisus-cmd-kpi-label">Full Audit Log</span>
          <p className="thrisus-cmd-kpi-meta">
            Immutable staff action and state-change log.
          </p>
          <Link href="/admin/audit" className="thrisus-cmd-outline-btn">
            Open Audit Log ↗
          </Link>
        </article>

        {hasAdminPermission(access.staffRole, "orders_read") &&
        access.staffRole !== "catalog_manager" ? (
          <article className="thrisus-cmd-kpi-card">
            <span className="thrisus-cmd-kpi-label">Shiprocket Console</span>
            <p className="thrisus-cmd-kpi-meta">
              Dispatch queue, AWB sync &amp; delivery exceptions.
            </p>
            <Link href="/admin/shipping" className="thrisus-cmd-outline-btn">
              Open Shipping ↗
            </Link>
          </article>
        ) : null}

        {hasAdminPermission(access.staffRole, "manage_staff") ? (
          <article className="thrisus-cmd-kpi-card">
            <span className="thrisus-cmd-kpi-label">Staff Access</span>
            <p className="thrisus-cmd-kpi-meta">
              Manage staff roles and §6A permissions.
            </p>
            <Link href="/admin/staff" className="thrisus-cmd-outline-btn">
              Manage Staff ↗
            </Link>
          </article>
        ) : null}
      </section>

      <section className="thrisus-cmd-panel">
        <div className="thrisus-cmd-panel__head">
          <div>
            <h2>Recent Staff Audit Events</h2>
            <p>Latest 10 audited operations recorded in Supabase.</p>
          </div>
          <Link href="/admin/audit" className="thrisus-cmd-outline-btn">
            View All
          </Link>
        </div>

        {events.length === 0 ? (
          <p className="thrisus-cmd-empty">No recent audit events found.</p>
        ) : (
          <ul className="thrisus-cmd-queue-list">
            {events.map((ev) => (
              <li key={ev.id} className="thrisus-cmd-queue-item">
                <div>
                  <strong>{ev.action}</strong>
                  <p>{JSON.stringify(ev.summary)}</p>
                </div>
                <span className="thrisus-cmd-cell-sub">
                  {new Date(ev.createdAt).toLocaleString("en-IN", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
