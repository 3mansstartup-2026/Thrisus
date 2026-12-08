import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";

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

  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";

  return (
    <div className="thrisus-admin-stack">
      <div className="thrisus-account-header">
        <div>
          <h1>Order Lookup &amp; Urgent Triage</h1>
          <p className="auth-lead">
            Mobile-first lookup shell for fulfillment and support staff. Order
            creation, Shiprocket dispatch, and refunds activate in Phase 3.
          </p>
        </div>
      </div>

      <section className="auth-card thrisus-admin-card" aria-labelledby="order-lookup-heading">
        <h2 id="order-lookup-heading">Find order by order number</h2>
        <form method="GET" action="/admin/orders" className="auth-form">
          <div className="auth-field">
            <label htmlFor="admin-order-query">Order number</label>
            <input
              id="admin-order-query"
              name="q"
              type="search"
              defaultValue={query}
              placeholder="e.g. TH-2026-0001"
            />
          </div>
          <button type="submit" className="smoke-action-link auth-submit">
            Lookup order
          </button>
        </form>

        {query ? (
          <p className="auth-alert auth-alert-error" role="status" style={{ marginTop: "1rem" }}>
            No live orders match <strong>{query}</strong> yet. Order tables and
            fulfillment mutations are scheduled for Phase 3 (T3.2–T3.4).
          </p>
        ) : null}
      </section>

      <section className="auth-card thrisus-admin-card" aria-labelledby="urgent-actions-heading">
        <h2 id="urgent-actions-heading">Role Permissions on Orders</h2>
        <ul className="thrisus-admin-audit-list">
          <li>
            Fulfillment state transitions:{" "}
            <strong>
              {hasAdminPermission(access.staffRole, "orders_fulfill")
                ? "Allowed"
                : "Denied"}
            </strong>
          </li>
          <li>
            Refund / cancel authorization:{" "}
            <strong>
              {hasAdminPermission(access.staffRole, "orders_refund_cancel")
                ? "Allowed (Owner)"
                : "Escalate to Owner"}
            </strong>
          </li>
        </ul>
      </section>
    </div>
  );
}
