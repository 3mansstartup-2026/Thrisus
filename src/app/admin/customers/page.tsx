import Link from "next/link";
import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const access = await requireAdminPageAccess(
    "orders_read",
    "/admin/customers"
  );
  if (
    access.status === "forbidden" ||
    !canRoleAccessAdminOrders(access.staffRole)
  ) {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="orders_read"
      />
    );
  }

  let customers: Array<{
    id: string;
    display_name: string;
    phone: string | null;
    created_at: string;
  }> = [];

  if (hasPublicSupabaseEnv()) {
    try {
      const supabase = createSupabaseAdminClient();
      const { data } = await supabase
        .from("profiles")
        .select("id, display_name, phone, created_at")
        .order("created_at", { ascending: false })
        .limit(25);
      customers = data ?? [];
    } catch {
      customers = [];
    }
  }

  return (
    <div className="thrisus-cmd-overview">
      <div className="thrisus-cmd-page-head">
        <div>
          <p className="thrisus-cmd-eyebrow">CRM &amp; Support</p>
          <h1>Customer Care Directory</h1>
          <p className="thrisus-cmd-subtitle">
            Registered THRISUS customer profiles for +91 phone order triage.
          </p>
        </div>
        <Link href="/admin/orders" className="thrisus-cmd-primary-btn">
          Order Lookup ↗
        </Link>
      </div>

      <section className="thrisus-cmd-panel">
        {customers.length === 0 ? (
          <p className="thrisus-cmd-empty">
            No customer profiles loaded in this environment.
          </p>
        ) : (
          <div className="thrisus-cmd-table-wrap">
            <table className="thrisus-cmd-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.display_name || "Customer"}</strong>
                    </td>
                    <td>{c.phone ?? "—"}</td>
                    <td>
                      {new Date(c.created_at).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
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
