import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { listAuditEventsForStaff } from "@/lib/admin/audit";
import { formatAuditEventSummary } from "@/lib/admin/event-summary";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  const access = await requireAdminPageAccess("audit_read_own", "/admin/audit");
  if (access.status === "forbidden") {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="audit_read_own"
      />
    );
  }

  const events = await listAuditEventsForStaff(25).catch(() => []);
  const canSeeAll = hasAdminPermission(access.staffRole, "audit_read_all");

  return (
    <div className="thrisus-admin-stack">
      <div className="thrisus-account-header">
        <div>
          <h1>Audit Log</h1>
          <p className="auth-lead">
            {canSeeAll
              ? "Viewing all redacted operational audit events (Owner scope)."
              : "Viewing your own redacted operational audit events (RLS-enforced)."}
          </p>
        </div>
      </div>

      <section className="auth-card thrisus-admin-card" aria-labelledby="audit-table-heading">
        <h2 id="audit-table-heading">Recorded Events ({events.length})</h2>
        {events.length === 0 ? (
          <p className="auth-lead" style={{ marginBottom: 0 }}>
            No audit events recorded yet.
          </p>
        ) : (
          <div className="thrisus-admin-table-wrap">
            <table className="thrisus-admin-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Actor Role</th>
                  <th>Target</th>
                  <th>Summary (Redacted)</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td>
                      <code>{event.action}</code>
                    </td>
                    <td>{event.actorRole ?? "—"}</td>
                    <td>
                      {event.targetType}
                      {event.targetId ? ` (${event.targetId.slice(0, 8)}…)` : ""}
                    </td>
                    <td>
                      <div>{formatAuditEventSummary(event.action, event.summary)}</div>
                      <details style={{ marginTop: "0.25rem" }}>
                        <summary style={{ cursor: "pointer", fontSize: "0.75rem", opacity: 0.8 }}>
                          View raw JSON
                        </summary>
                        <code>{JSON.stringify(event.summary)}</code>
                      </details>
                    </td>
                    <td>{event.createdAt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
