import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { PrintInvoiceButton } from "@/components/admin/PrintInvoiceButton";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";
import { getAdminOrderDetailForStaff } from "@/lib/admin/order-operations-service";
import {
  computeHsn7117GstSplit,
  HSN_IMITATION_JEWELLERY,
} from "@/lib/orders/gst-invoice";

export const dynamic = "force-dynamic";

export default async function AdminOrderGstInvoicePage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const access = await requireAdminPageAccess(
    "orders_read",
    `/admin/orders/${orderId}/invoice`
  );

  if (access.status === "forbidden" || !canRoleAccessAdminOrders(access.staffRole)) {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="orders_read"
      />
    );
  }

  const order = await getAdminOrderDetailForStaff({
    session: access.session,
    orderId,
  }).catch(() => null);

  if (!order) {
    notFound();
  }

  const gst = computeHsn7117GstSplit({
    totalPaise: order.totalPaise,
    shippingState: order.deliveryAddress.state,
  });

  return (
    <div className="thrisus-invoice-page" data-testid="admin-gst-invoice">
      <div className="thrisus-invoice-toolbar thrisus-no-print">
        <Link
          href={`/admin/orders/${encodeURIComponent(order.orderId)}`}
          className="thrisus-cmd-outline-btn"
        >
          ← Back to Order #{order.orderNumber}
        </Link>
        <PrintInvoiceButton />
      </div>

      <article className="thrisus-invoice-sheet">
        <header className="thrisus-invoice-header">
          <div className="thrisus-invoice-brand-col">
            <div className="thrisus-invoice-brand-row">
              <BrandLogo variant="mark" surface="light" priority />
              <div>
                <p className="thrisus-cmd-eyebrow">Tax Invoice (Original for Recipient)</p>
                <h1>THRISHU’S ORNAMENTS</h1>
              </div>
            </div>
            <p>
              Imitation &amp; Fashion Jewellery • HSN {HSN_IMITATION_JEWELLERY} (3% GST)
            </p>
            <p>Origin State: Tamil Nadu (33)</p>
          </div>
          <div className="thrisus-invoice-meta">
            <div>
              <span>Invoice / Order No.</span>
              <strong>#{order.orderNumber}</strong>
            </div>
            <div>
              <span>Order Date</span>
              <strong>
                {new Date(order.createdAt).toLocaleDateString("en-IN", {
                  dateStyle: "medium",
                })}
              </strong>
            </div>
            <div>
              <span>Payment</span>
              <strong>
                {order.paymentMethod.toUpperCase()} ({order.paymentStatus})
              </strong>
            </div>
          </div>
        </header>

        <section className="thrisus-invoice-parties">
          <div>
            <h2>Bill To / Ship To</h2>
            <p>
              <strong>{order.deliveryAddress.recipientName}</strong>
            </p>
            <p>{order.deliveryAddress.line1}</p>
            {order.deliveryAddress.line2 ? <p>{order.deliveryAddress.line2}</p> : null}
            <p>
              {order.deliveryAddress.city}, {order.deliveryAddress.state} –{" "}
              {order.deliveryAddress.postalCode}
            </p>
            <p>Phone: {order.deliveryAddress.phone}</p>
          </div>
          <div>
            <h2>Tax Supply Classification</h2>
            <p>
              Place of Supply: <strong>{order.deliveryAddress.state}</strong>
            </p>
            <p>
              Supply Type:{" "}
              <strong>
                {gst.taxMode === "intra_state"
                  ? "Intra-State (Tamil Nadu — CGST 1.5% + SGST 1.5%)"
                  : "Inter-State (IGST 3%)"}
              </strong>
            </p>
          </div>
        </section>

        <table className="thrisus-invoice-table">
          <thead>
            <tr>
              <th>Description</th>
              <th>SKU</th>
              <th>HSN</th>
              <th>Qty</th>
              <th>Unit Rate</th>
              <th>Amount (Incl. GST)</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.productTitle}</strong>
                  {item.colorLabel || item.sizeLabel ? (
                    <div className="thrisus-cmd-cell-sub">
                      {[item.colorLabel, item.sizeLabel].filter(Boolean).join(" • ")}
                    </div>
                  ) : null}
                </td>
                <td><code>{item.sku}</code></td>
                <td>{HSN_IMITATION_JEWELLERY}</td>
                <td className="thrisus-tabular">{item.quantity}</td>
                <td className="thrisus-tabular">
                  {formatInrFromPaise(item.unitPricePaise)}
                </td>
                <td className="thrisus-tabular">
                  <strong>{formatInrFromPaise(item.lineTotalPaise)}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="thrisus-invoice-summary">
          <div>
            <p className="thrisus-cmd-cell-sub">
              Declaration: Goods supplied are imitation/fashion jewellery classified
              under HSN {HSN_IMITATION_JEWELLERY}. All amounts are computed in
              server-authoritative integer paise.
            </p>
          </div>
          <dl className="thrisus-invoice-totals">
            <div>
              <dt>Taxable Value</dt>
              <dd className="thrisus-tabular">
                {formatInrFromPaise(gst.taxableValuePaise)}
              </dd>
            </div>
            {gst.taxMode === "intra_state" ? (
              <>
                <div>
                  <dt>CGST (1.5%)</dt>
                  <dd className="thrisus-tabular">
                    {formatInrFromPaise(gst.cgstPaise)}
                  </dd>
                </div>
                <div>
                  <dt>SGST (1.5%)</dt>
                  <dd className="thrisus-tabular">
                    {formatInrFromPaise(gst.sgstPaise)}
                  </dd>
                </div>
              </>
            ) : (
              <div>
                <dt>IGST (3%)</dt>
                <dd className="thrisus-tabular">
                  {formatInrFromPaise(gst.igstPaise)}
                </dd>
              </div>
            )}
            {order.discountPaise > 0 ? (
              <div>
                <dt>Promo Discount</dt>
                <dd className="thrisus-tabular">
                  −{formatInrFromPaise(order.discountPaise)}
                </dd>
              </div>
            ) : null}
            <div className="thrisus-invoice-totals__grand">
              <dt>Grand Total (INR)</dt>
              <dd className="thrisus-tabular">
                {formatInrFromPaise(gst.grandTotalPaise)}
              </dd>
            </div>
          </dl>
        </section>
      </article>
    </div>
  );
}
