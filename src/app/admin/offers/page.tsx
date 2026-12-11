import Link from "next/link";
import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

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

  let promotions: Array<{
    id: string;
    code: string;
    discount_type: string;
    discount_value: number;
    min_order_paise: number;
    active: boolean;
  }> = [];

  if (hasPublicSupabaseEnv()) {
    try {
      const supabase = createSupabaseAdminClient();
      const { data } = await supabase
        .from("promotions")
        .select(
          "id, code, discount_type, discount_value, min_order_paise, active"
        )
        .order("created_at", { ascending: false })
        .limit(20);
      promotions = data ?? [];
    } catch {
      promotions = [];
    }
  }

  return (
    <div className="thrisus-cmd-overview">
      <div className="thrisus-cmd-page-head">
        <div>
          <p className="thrisus-cmd-eyebrow">Merchandising &amp; Promos</p>
          <h1>Coupons &amp; Offers</h1>
          <p className="thrisus-cmd-subtitle">
            Server-verified promotional codes and discount thresholds enforced at checkout.
          </p>
        </div>
        <Link href="/admin/operations" className="thrisus-cmd-primary-btn">
          Manage Promotions ↗
        </Link>
      </div>

      <section className="thrisus-cmd-panel">
        {promotions.length === 0 ? (
          <p className="thrisus-cmd-empty">
            No live promotions loaded in this environment. Open Operations to create or configure promo codes.
          </p>
        ) : (
          <div className="thrisus-cmd-table-wrap">
            <table className="thrisus-cmd-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Discount</th>
                  <th>Min Order</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {promotions.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <code>{p.code}</code>
                    </td>
                    <td className="thrisus-tabular">
                      {p.discount_type === "percentage"
                        ? `${p.discount_value}%`
                        : formatInrFromPaise(p.discount_value)}
                    </td>
                    <td className="thrisus-tabular">
                      {formatInrFromPaise(p.min_order_paise)}
                    </td>
                    <td>
                      <span
                        className={`thrisus-status-badge thrisus-status-badge--${
                          p.active ? "success" : "neutral"
                        }`}
                      >
                        {p.active ? "Active" : "Inactive"}
                      </span>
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
