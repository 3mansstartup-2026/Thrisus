"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { CloseIcon } from "@/components/ui/icons";
import type { AdminOrderDetailDTO } from "@/lib/admin/order-operations-schemas";
import {
  buildWhatsAppOrderUrl,
  type OrderAlertEvent,
} from "@/lib/notifications/order-alert-formatters";
import { isHighValueCodOrder } from "@/lib/orders/gst-invoice";
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
} from "@/lib/orders/state-machine";
import { getShipmentStatusMeta } from "@/lib/shipping/state-machine";

export interface AdminOrderDrawerProps {
  orderId: string;
  onClose: () => void;
  onOrderMutated?: () => void;
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function AdminOrderDrawer({
  orderId,
  onClose,
  onOrderMutated,
}: AdminOrderDrawerProps) {
  const [detail, setDetail] = useState<AdminOrderDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionNote, setActionNote] = useState("");

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(orderId)}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as {
        ok?: boolean;
        order?: AdminOrderDetailDTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.order) {
        setError(json.error?.message ?? "Unable to load order details.");
        return;
      }
      setDetail(json.order);
    } catch {
      setError("Network error while loading order detail.");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((raw: unknown) => {
        const json = raw as {
          ok?: boolean;
          order?: AdminOrderDetailDTO;
          error?: { message?: string };
        };
        if (!active) return;
        if (!json.ok || !json.order) {
          setError(json.error?.message ?? "Unable to load order details.");
          return;
        }
        setDetail(json.order);
      })
      .catch(() => {
        if (active) setError("Network error while loading order detail.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function runOrderAction(
    action: "advance_processing" | "escalate_refund_or_cancel" | "cancel_order" | "add_note",
    noteOverride?: string
  ) {
    setBusyAction(action);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(orderId)}/actions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            note: noteOverride ?? (actionNote.trim() || undefined),
          }),
        }
      );
      const json = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Order action failed.");
        return;
      }
      setFeedback(`Action "${action.replace(/_/g, " ")}" recorded.`);
      setActionNote("");
      await loadDetail();
      onOrderMutated?.();
    } catch {
      setError("Network error while running order action.");
    } finally {
      setBusyAction(null);
    }
  }

  async function runDispatchShipment() {
    setBusyAction("dispatch");
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/shipments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to dispatch Shiprocket shipment.");
        return;
      }
      setFeedback("Shiprocket dispatch / AWB trigger completed.");
      await loadDetail();
      onOrderMutated?.();
    } catch {
      setError("Network error during Shiprocket dispatch.");
    } finally {
      setBusyAction(null);
    }
  }

  async function runSyncTracking(shipmentId: string) {
    setBusyAction("sync");
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/shipments/${encodeURIComponent(shipmentId)}/sync`,
        { method: "POST" }
      );
      const json = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to sync Shiprocket tracking.");
        return;
      }
      setFeedback("Shipment tracking synced.");
      await loadDetail();
      onOrderMutated?.();
    } catch {
      setError("Network error while syncing shipment tracking.");
    } finally {
      setBusyAction(null);
    }
  }

  async function runSendSmsAlert(alertEvent: OrderAlertEvent) {
    setBusyAction("notify");
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(orderId)}/notify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event: alertEvent }),
        }
      );
      const raw: unknown = await res.json();
      const json = raw as {
        ok?: boolean;
        deliveryStatus?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to trigger SMS alert.");
        return;
      }
      setFeedback(
        json.deliveryStatus === "sent"
          ? "Customer SMS update sent via TextBee."
          : `SMS logged (${json.deliveryStatus ?? "skipped_unconfigured"}).`
      );
      await loadDetail();
    } catch {
      setError("Network error while sending SMS update.");
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div
      className="thrisus-cmd-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Order inspection drawer"
      data-testid="admin-order-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="thrisus-cmd-drawer">
        <div className="thrisus-cmd-drawer__head">
          <div>
            <p className="thrisus-cmd-eyebrow">Unified Order Inspector</p>
            <h2>
              {detail ? `Order #${detail.orderNumber}` : "Loading Order..."}
            </h2>
          </div>
          <div className="thrisus-cmd-drawer__head-actions">
            <Link
              href={`/admin/orders/${encodeURIComponent(orderId)}/invoice`}
              target="_blank"
              rel="noopener noreferrer"
              className="thrisus-cmd-outline-btn"
              data-testid="admin-order-print-invoice-link"
            >
              Print GST Invoice ↗
            </Link>
            <Link
              href={`/admin/orders/${encodeURIComponent(orderId)}`}
              className="thrisus-cmd-outline-btn"
            >
              Full Page ↗
            </Link>
            <button
              type="button"
              className="thrisus-cmd-drawer__close"
              onClick={onClose}
              aria-label="Close order drawer"
              data-testid="admin-order-drawer-close"
            >
              <CloseIcon width={18} height={18} />
            </button>
          </div>
        </div>

        <div className="thrisus-cmd-drawer__body">
          {error ? (
            <p className="auth-alert auth-alert-error" role="alert">
              {error}
            </p>
          ) : null}
          {feedback ? (
            <p className="auth-alert auth-alert-success" role="status">
              {feedback}
            </p>
          ) : null}

          {loading ? (
            <p className="thrisus-cmd-empty">Loading Supabase order snapshot...</p>
          ) : !detail ? (
            <p className="thrisus-cmd-empty">Order details unavailable.</p>
          ) : (
            <div className="thrisus-cmd-drawer__sections">
              {/* Status Overview */}
              <section className="thrisus-cmd-drawer__card">
                <div className="thrisus-cmd-drawer__badges">
                  {(() => {
                    const oMeta = ORDER_STATUS_META[detail.orderStatus] ?? {
                      label: detail.orderStatus,
                      tone: "neutral" as const,
                    };
                    const pMeta = PAYMENT_STATUS_META[detail.paymentStatus] ?? {
                      label: detail.paymentStatus,
                      tone: "neutral" as const,
                    };
                    return (
                      <>
                        <span
                          className={`thrisus-status-badge thrisus-status-badge--${oMeta.tone}`}
                        >
                          Order: {oMeta.label}
                        </span>
                        <span
                          className={`thrisus-status-badge thrisus-status-badge--${pMeta.tone}`}
                        >
                          Payment: {pMeta.label}
                        </span>
                      </>
                    );
                  })()}
                  {detail.shipment ? (
                    <span
                      className={`thrisus-status-badge thrisus-status-badge--${
                        getShipmentStatusMeta(detail.shipment.status).tone
                      }`}
                    >
                      Shipping: {getShipmentStatusMeta(detail.shipment.status).label}
                    </span>
                  ) : null}
                </div>
                <p className="thrisus-cmd-cell-sub">
                  Created {formatDateTime(detail.createdAt)} • Total{" "}
                  <strong className="thrisus-tabular">
                    {formatInrFromPaise(detail.totalPaise)}
                  </strong>
                </p>
              </section>

              {/* Razorpay Payments Panel */}
              <section className="thrisus-cmd-drawer__card">
                <h3>Razorpay &amp; Payment Ledger</h3>
                {detail.payments.length === 0 ? (
                  <p className="thrisus-cmd-cell-sub">
                    Method: {detail.paymentMethod.toUpperCase()} • No gateway
                    attempt rows recorded.
                  </p>
                ) : (
                  <ul className="thrisus-cmd-drawer__list">
                    {detail.payments.map((pay) => (
                      <li key={pay.id}>
                        <div>
                          <strong>
                            {pay.provider.toUpperCase()} ({pay.status})
                          </strong>
                          <div className="thrisus-cmd-cell-sub">
                            Order: <code>{pay.providerOrderId ?? "—"}</code> •
                            Payment: <code>{pay.providerPaymentId ?? "—"}</code>
                          </div>
                          <div className="thrisus-cmd-cell-sub">
                            Method: {pay.paymentMethodType ?? "—"} • Signature:{" "}
                            {pay.signatureVerified ? "Verified ✓" : "Unverified"}
                          </div>
                        </div>
                        <strong className="thrisus-tabular">
                          {formatInrFromPaise(pay.amountPaise)}
                        </strong>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="thrisus-cmd-drawer__actions">
                  {detail.permissions.canAdvanceProcessing ? (
                    <button
                      type="button"
                      className="thrisus-cmd-outline-btn"
                      disabled={busyAction !== null}
                      onClick={() => void runOrderAction("advance_processing")}
                    >
                      Mark Processing
                    </button>
                  ) : null}
                  {detail.permissions.canEscalateRefundOrCancel ? (
                    <button
                      type="button"
                      className="thrisus-cmd-outline-btn"
                      disabled={busyAction !== null}
                      onClick={() =>
                        void runOrderAction(
                          "escalate_refund_or_cancel",
                          "Refund / cancellation escalated from Order Drawer."
                        )
                      }
                    >
                      Escalate Refund
                    </button>
                  ) : null}
                </div>
              </section>

              {/* Shiprocket Fulfilment Panel */}
              <section className="thrisus-cmd-drawer__card">
                <h3>Shiprocket Fulfilment</h3>
                {isHighValueCodOrder({
                  paymentMethod: detail.paymentMethod,
                  paymentStatus: detail.paymentStatus,
                  totalPaise: detail.totalPaise,
                }) ? (
                  <p
                    className="auth-alert auth-alert-error"
                    role="status"
                    data-testid="admin-cod-risk-warning"
                  >
                    <strong>Verify COD via Call / WhatsApp:</strong> Unpaid COD
                    order exceeds ₹2,999 ({formatInrFromPaise(detail.totalPaise)}).
                    Confirm buyer intent before Shiprocket AWB dispatch.
                  </p>
                ) : null}
                {detail.shipment ? (
                  <>
                    <div className="thrisus-cmd-cell-sub">
                      Courier:{" "}
                      <strong>
                        {detail.shipment.courierName ?? "Assigned"}
                      </strong>{" "}
                      • AWB:{" "}
                      <code>{detail.shipment.awbNumber ?? "Pending"}</code>
                    </div>
                    {detail.shipment.events.length > 0 ? (
                      <ul className="thrisus-cmd-drawer__list">
                        {detail.shipment.events.slice(0, 4).map((ev) => (
                          <li key={ev.id}>
                            <div>
                              <strong>
                                {ev.providerStatusLabel ?? ev.activity ?? "Tracking Update"}
                              </strong>
                              <div className="thrisus-cmd-cell-sub">
                                {ev.location ?? "Hub"} •{" "}
                                {formatDateTime(ev.eventTimestamp ?? ev.createdAt)}
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </>
                ) : (
                  <p className="thrisus-cmd-cell-sub">
                    No Shiprocket shipment created yet.
                  </p>
                )}

                <div className="thrisus-cmd-drawer__actions">
                  {detail.permissions.canDispatchShipment ? (
                    <button
                      type="button"
                      className="thrisus-cmd-primary-btn"
                      disabled={busyAction !== null}
                      onClick={() => void runDispatchShipment()}
                    >
                      {busyAction === "dispatch"
                        ? "Dispatching..."
                        : "Dispatch / Assign AWB"}
                    </button>
                  ) : null}
                  {detail.shipment ? (
                    <button
                      type="button"
                      className="thrisus-cmd-outline-btn"
                      disabled={busyAction !== null}
                      onClick={() => void runSyncTracking(detail.shipment!.shipmentId)}
                    >
                      {busyAction === "sync" ? "Syncing..." : "Sync Tracking"}
                    </button>
                  ) : null}
                </div>
              </section>

              {/* Customer Notifications (SMS + 1-Click WhatsApp) */}
              <section className="thrisus-cmd-drawer__card">
                <h3>Customer Notifications</h3>
                <div className="thrisus-cmd-drawer__actions">
                  {(() => {
                    const alertEvent: OrderAlertEvent =
                      detail.shipment?.awbNumber
                        ? "dispatched"
                        : "confirmed";
                    const whatsappHref = buildWhatsAppOrderUrl({
                      phone: detail.deliveryAddress.phone,
                      event: alertEvent,
                      orderNumber: detail.orderNumber,
                      customerName: detail.deliveryAddress.recipientName,
                      awbNumber: detail.shipment?.awbNumber ?? null,
                      courierName: detail.shipment?.courierName ?? null,
                      trackingUrl: detail.shipment?.trackingUrl ?? null,
                    });
                    return (
                      <>
                        <button
                          type="button"
                          className="thrisus-cmd-outline-btn"
                          disabled={busyAction !== null}
                          onClick={() => void runSendSmsAlert(alertEvent)}
                          data-testid="admin-order-send-sms-btn"
                        >
                          {busyAction === "notify"
                            ? "Sending SMS..."
                            : "Send SMS Update"}
                        </button>
                        {whatsappHref ? (
                          <a
                            href={whatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="thrisus-cmd-outline-btn"
                            data-testid="admin-order-whatsapp-link"
                          >
                            Open WhatsApp Message ↗
                          </a>
                        ) : null}
                      </>
                    );
                  })()}
                </div>
              </section>

              {/* Customer & Address Snapshot */}
              <section className="thrisus-cmd-drawer__card">
                <h3>Customer &amp; Delivery Snapshot</h3>
                <p className="thrisus-cmd-cell-sub">
                  <strong>{detail.deliveryAddress.recipientName}</strong> •{" "}
                  {detail.deliveryAddress.phone}
                  {detail.customerEmail ? ` • ${detail.customerEmail}` : ""}
                </p>
                <p className="thrisus-cmd-cell-sub">
                  {detail.deliveryAddress.line1}
                  {detail.deliveryAddress.line2
                    ? `, ${detail.deliveryAddress.line2}`
                    : ""}
                  , {detail.deliveryAddress.city}, {detail.deliveryAddress.state}{" "}
                  — {detail.deliveryAddress.postalCode}
                </p>
              </section>

              {/* Itemized Paise Breakdown */}
              <section className="thrisus-cmd-drawer__card">
                <h3>Itemized Paise Breakdown</h3>
                <ul className="thrisus-cmd-drawer__list">
                  {detail.items.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>{item.productTitle}</strong>
                        <div className="thrisus-cmd-cell-sub">
                          {item.sku} • Qty {item.quantity}
                        </div>
                      </div>
                      <strong className="thrisus-tabular">
                        {formatInrFromPaise(item.lineTotalPaise)}
                      </strong>
                    </li>
                  ))}
                </ul>
                <div className="thrisus-cmd-drawer__totals">
                  <span>Subtotal</span>
                  <span className="thrisus-tabular">
                    {formatInrFromPaise(detail.subtotalPaise)}
                  </span>
                  <span>Shipping + COD Fee</span>
                  <span className="thrisus-tabular">
                    {formatInrFromPaise(detail.shippingPaise + detail.codFeePaise)}
                  </span>
                  {detail.discountPaise > 0 ? (
                    <>
                      <span>Discount</span>
                      <span className="thrisus-tabular">
                        -{formatInrFromPaise(detail.discountPaise)}
                      </span>
                    </>
                  ) : null}
                  <strong>Total</strong>
                  <strong className="thrisus-tabular">
                    {formatInrFromPaise(detail.totalPaise)}
                  </strong>
                </div>
              </section>

              {/* Staff Audit Trail */}
              <section className="thrisus-cmd-drawer__card">
                <h3>Staff Audit Trail</h3>
                {detail.auditEvents.length === 0 ? (
                  <p className="thrisus-cmd-cell-sub">No staff audit notes yet.</p>
                ) : (
                  <ul className="thrisus-cmd-drawer__list">
                    {detail.auditEvents.slice(0, 5).map((ev) => (
                      <li key={ev.id}>
                        <div>
                          <strong>{ev.action}</strong>
                          <div className="thrisus-cmd-cell-sub">
                            {JSON.stringify(ev.summary)} • {formatDateTime(ev.createdAt)}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
