"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { Button } from "@/components/ui/Button";
import type {
  AdminOrderAction,
  AdminOrderDetailDTO,
} from "@/lib/admin/order-operations-schemas";
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
} from "@/lib/orders/state-machine";
import { getShipmentStatusMeta } from "@/lib/shipping/state-machine";
import type { StaffRole } from "@/types/database.types";

export interface AdminOrderDetailWorkspaceProps {
  initialOrder: AdminOrderDetailDTO;
  staffRole: StaffRole;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function makeDispatchKey(orderId: string): string {
  return `shp-${orderId.slice(0, 8)}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AdminOrderDetailWorkspace({
  initialOrder,
  staffRole,
}: AdminOrderDetailWorkspaceProps) {
  const [order, setOrder] = useState<AdminOrderDetailDTO>(initialOrder);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [opsNote, setOpsNote] = useState("");
  const [escalateReason, setEscalateReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  // Optional dispatch specs when creating shipment inline (reuses T3.3)
  const [pkgWeight, setPkgWeight] = useState("");
  const [pkgLen, setPkgLen] = useState("");
  const [pkgBreadth, setPkgBreadth] = useState("");
  const [pkgHeight, setPkgHeight] = useState("");

  const orderMeta = ORDER_STATUS_META[order.orderStatus];
  const payMeta = PAYMENT_STATUS_META[order.paymentStatus];
  const shipMeta = order.shipment
    ? getShipmentStatusMeta(order.shipment.status)
    : null;

  async function runOrderAction(
    action: AdminOrderAction,
    noteText?: string,
    confirmText?: string
  ) {
    if (confirmText && !window.confirm(confirmText)) {
      return;
    }

    setBusyKey(action);
    setErrorMsg(null);
    setNotice(null);

    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderId)}/actions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            ...(noteText?.trim() ? { note: noteText.trim() } : {}),
          }),
        }
      );

      const json = (await res.json()) as {
        ok: boolean;
        disposition?: string;
        order?: AdminOrderDetailDTO;
        error?: { message?: string };
      };

      if (!res.ok || !json.ok || !json.order) {
        setErrorMsg(json.error?.message ?? "Order action failed.");
        return;
      }

      setOrder(json.order);
      if (action === "add_note") setOpsNote("");
      if (action === "escalate_refund_or_cancel") setEscalateReason("");
      if (action === "cancel_order") setCancelReason("");
      setNotice(
        `Action applied (${json.disposition ?? action}) · Audit event recorded.`
      );
    } catch {
      setErrorMsg("Network error while updating order.");
    } finally {
      setBusyKey(null);
    }
  }

  async function reloadOrderDetail() {
    const res = await fetch(
      `/api/admin/orders/${encodeURIComponent(order.orderId)}`,
      { cache: "no-store" }
    );
    const json = (await res.json()) as {
      ok: boolean;
      order?: AdminOrderDetailDTO;
    };
    if (res.ok && json.ok && json.order) {
      setOrder(json.order);
    }
  }

  async function handleShiprocketDispatch(e: FormEvent) {
    e.preventDefault();
    if (!order.permissions.canDispatchShipment) return;

    const w = pkgWeight.trim() ? Number.parseInt(pkgWeight.trim(), 10) : undefined;
    const l = pkgLen.trim() ? Number.parseFloat(pkgLen.trim()) : undefined;
    const b = pkgBreadth.trim() ? Number.parseFloat(pkgBreadth.trim()) : undefined;
    const h = pkgHeight.trim() ? Number.parseFloat(pkgHeight.trim()) : undefined;
    const hasCustomPkg =
      w !== undefined || l !== undefined || b !== undefined || h !== undefined;

    if (hasCustomPkg && (!w || !l || !b || !h)) {
      setErrorMsg(
        "Provide weight, length, breadth, and height or configure approved server defaults."
      );
      return;
    }

    if (
      !window.confirm(
        `Create Shiprocket staging shipment for order ${order.orderNumber}?`
      )
    ) {
      return;
    }

    setBusyKey("dispatch");
    setErrorMsg(null);
    setNotice(null);

    try {
      const res = await fetch("/api/admin/shipments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.orderId,
          idempotencyKey: makeDispatchKey(order.orderId),
          ...(hasCustomPkg
            ? {
                packageSpec: {
                  weightGrams: w,
                  lengthCm: l,
                  breadthCm: b,
                  heightCm: h,
                },
              }
            : {}),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error?.message ?? "Shiprocket dispatch failed.");
        return;
      }
      await reloadOrderDetail();
      setNotice("Shiprocket shipment created via T3.3 staging pipeline.");
    } catch {
      setErrorMsg("Network error creating shipment.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSyncTracking() {
    if (!order.shipment || !order.permissions.canDispatchShipment) return;
    setBusyKey("sync_tracking");
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/shipments/${encodeURIComponent(order.shipment.shipmentId)}/sync`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "sync_tracking" }),
        }
      );
      const json = (await res.json()) as {
        ok: boolean;
        disposition?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error?.message ?? "Unable to sync tracking.");
        return;
      }
      await reloadOrderDetail();
      setNotice(`Synced tracking (${json.disposition ?? "updated"}).`);
    } catch {
      setErrorMsg("Network error syncing tracking.");
    } finally {
      setBusyKey(null);
    }
  }

  const canDispatchPreConditions =
    order.permissions.canDispatchShipment &&
    !order.shipment &&
    (order.orderStatus === "confirmed" || order.orderStatus === "processing") &&
    (order.paymentMethod === "cod" || order.paymentStatus === "captured");

  return (
    <div className="thrisus-admin-stack" data-testid="admin-order-detail">
      <div className="thrisus-account-header">
        <div>
          <p style={{ margin: "0 0 0.25rem" }}>
            <Link href="/admin/orders" className="thrisus-inline-link">
              ← Back to Order Lookup
            </Link>
          </p>
          <h1 className="thrisus-order-number">Order {order.orderNumber}</h1>
          <p className="auth-lead">
            Placed {formatDateTime(order.createdAt)} · Role scope: {staffRole}
          </p>
        </div>

        <div className="thrisus-order-badges">
          <span
            className={`thrisus-status-badge thrisus-status-badge--${orderMeta.tone}`}
            role="status"
          >
            Order: {orderMeta.label}
          </span>
          <span
            className={`thrisus-status-badge thrisus-status-badge--${payMeta.tone}`}
          >
            Payment: {payMeta.label}
          </span>
          {order.needsReconciliation ? (
            <span className="thrisus-status-badge thrisus-status-badge--warning">
              Needs Review: {order.reconciliationReason ?? "FLAGGED"}
            </span>
          ) : null}
        </div>
      </div>

      {notice ? (
        <div
          className="auth-alert auth-alert-success"
          role="status"
          data-testid="admin-order-action-notice"
        >
          {notice}
        </div>
      ) : null}

      {errorMsg ? (
        <div
          className="auth-alert auth-alert-error"
          role="alert"
          data-testid="admin-order-action-error"
        >
          {errorMsg}
        </div>
      ) : null}

      <div className="thrisus-admin-detail-grid">
        <section
          className="auth-card thrisus-admin-card"
          aria-labelledby="detail-customer-heading"
        >
          <h2 id="detail-customer-heading">Customer &amp; Delivery Snapshot</h2>
          <dl className="thrisus-checkout-lines">
            <div className="thrisus-checkout-line">
              <dt>Account Type</dt>
              <dd>
                {order.customerType === "registered"
                  ? "Registered Account"
                  : "Verified Guest Session"}
              </dd>
            </div>
            {order.customerEmail ? (
              <div className="thrisus-checkout-line">
                <dt>Verified Email</dt>
                <dd>{order.customerEmail}</dd>
              </div>
            ) : null}
            <div className="thrisus-checkout-line">
              <dt>Recipient</dt>
              <dd>{order.deliveryAddress.recipientName}</dd>
            </div>
            <div className="thrisus-checkout-line">
              <dt>Phone</dt>
              <dd>{order.deliveryAddress.phone}</dd>
            </div>
            <div className="thrisus-checkout-line">
              <dt>Shipping Address</dt>
              <dd>
                {order.deliveryAddress.line1}
                {order.deliveryAddress.line2
                  ? `, ${order.deliveryAddress.line2}`
                  : ""}
                <br />
                {order.deliveryAddress.city}, {order.deliveryAddress.state} —{" "}
                {order.deliveryAddress.postalCode}
              </dd>
            </div>
          </dl>
        </section>

        <section
          className="auth-card thrisus-admin-card"
          aria-labelledby="detail-totals-heading"
        >
          <h2 id="detail-totals-heading">Totals &amp; Payment State</h2>
          <dl className="thrisus-checkout-lines">
            <div className="thrisus-checkout-line">
              <dt>Payment Method</dt>
              <dd>
                {order.paymentMethod === "cod"
                  ? "Cash on Delivery (COD)"
                  : "Razorpay Prepaid (Test Mode)"}
              </dd>
            </div>
            <div className="thrisus-checkout-line">
              <dt>Item Subtotal</dt>
              <dd>{formatInrFromPaise(order.subtotalPaise)}</dd>
            </div>
            <div className="thrisus-checkout-line">
              <dt>Discount {order.promoCode ? `(${order.promoCode})` : ""}</dt>
              <dd>
                {order.discountPaise > 0
                  ? `-${formatInrFromPaise(order.discountPaise)}`
                  : "₹0"}
              </dd>
            </div>
            <div className="thrisus-checkout-line">
              <dt>Shipping Fee</dt>
              <dd>{formatInrFromPaise(order.shippingPaise)}</dd>
            </div>
            <div className="thrisus-checkout-line">
              <dt>COD Fee</dt>
              <dd>{formatInrFromPaise(order.codFeePaise)}</dd>
            </div>
            <div className="thrisus-checkout-line">
              <dt>Tax</dt>
              <dd>{formatInrFromPaise(order.taxPaise)}</dd>
            </div>
            <div className="thrisus-checkout-line thrisus-checkout-line--total">
              <dt>Order Total</dt>
              <dd>{formatInrFromPaise(order.totalPaise)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="detail-items-heading"
      >
        <h2 id="detail-items-heading">
          Ordered Pieces Snapshot ({order.items.length})
        </h2>
        <ul className="thrisus-shipping-list">
          {order.items.map((item) => (
            <li key={item.id} className="thrisus-shipping-item">
              <div style={{ minWidth: 0 }}>
                <strong>{item.productTitle}</strong>
                <p className="thrisus-address-card__lines">
                  SKU: <code>{item.sku}</code>
                  {item.sizeLabel ? ` · Size ${item.sizeLabel}` : ""}
                  {item.colorLabel ? ` · ${item.colorLabel}` : ""} · Unit{" "}
                  {formatInrFromPaise(item.unitPricePaise)} × {item.quantity}
                </p>
              </div>
              <strong className="thrisus-tabular">
                {formatInrFromPaise(item.lineTotalPaise)}
              </strong>
            </li>
          ))}
        </ul>
      </section>

      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="detail-payments-heading"
      >
        <h2 id="detail-payments-heading">Payments &amp; Refunds Ledger</h2>
        {order.payments.length === 0 ? (
          <p className="thrisus-address-card__lines">
            No payment attempts recorded yet (COD settlement tracked via shipment).
          </p>
        ) : (
          <ul className="thrisus-shipping-list">
            {order.payments.map((p) => (
              <li key={p.id} className="thrisus-shipping-item">
                <div>
                  <strong>
                    Attempt #{p.attemptNumber} · {p.provider.toUpperCase()} ({p.status})
                  </strong>
                  <p className="thrisus-address-card__lines">
                    Amount: {formatInrFromPaise(p.amountPaise)}
                    {p.providerOrderId ? ` · Order Ref: ${p.providerOrderId}` : ""}
                    {p.providerPaymentId ? ` · Pay Ref: ${p.providerPaymentId}` : ""}
                    {p.safeErrorCode ? ` · Error: ${p.safeErrorCode}` : ""}
                  </p>
                </div>
                <span className="thrisus-address-card__lines">
                  {formatDateTime(p.capturedAt ?? p.failedAt ?? p.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}

        {order.refunds.length > 0 ? (
          <div style={{ marginTop: "1rem" }}>
            <h3 className="thrisus-tracking-subheading">Recorded Refunds</h3>
            <ul className="thrisus-shipping-list">
              {order.refunds.map((r) => (
                <li key={r.id} className="thrisus-shipping-item">
                  <div>
                    <strong>
                      Refund {r.status.toUpperCase()} ·{" "}
                      {formatInrFromPaise(r.amountPaise)}
                    </strong>
                    <p className="thrisus-address-card__lines">
                      {r.providerRefundId ?? "Pending Ref"} ·{" "}
                      {r.reason ?? "No reason text"}
                    </p>
                  </div>
                  <span>{formatDateTime(r.processedAt ?? r.createdAt)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="detail-shipment-heading"
      >
        <div className="thrisus-account-card__head">
          <h2 id="detail-shipment-heading">Shiprocket Fulfilment &amp; Tracking</h2>
          <Link href="/admin/shipping" className="thrisus-inline-link">
            Open Exception Queue
          </Link>
        </div>

        {order.shipment ? (
          <div style={{ display: "grid", gap: "0.75rem" }}>
            <div className="thrisus-order-badges">
              <span
                className={`thrisus-status-badge thrisus-status-badge--${
                  shipMeta?.tone ?? "neutral"
                }`}
              >
                {shipMeta?.label ?? order.shipment.status}
              </span>
              {order.paymentMethod === "cod" ? (
                <span className="thrisus-status-badge thrisus-status-badge--neutral">
                  COD Reconciliation: {order.shipment.codReconciliationStatus}
                </span>
              ) : null}
            </div>
            <dl className="thrisus-checkout-lines">
              <div className="thrisus-checkout-line">
                <dt>AWB / Courier</dt>
                <dd>
                  <code>{order.shipment.awbNumber ?? "Unassigned"}</code> ·{" "}
                  {order.shipment.courierName ?? "Pending courier"}
                </dd>
              </div>
              <div className="thrisus-checkout-line">
                <dt>Provider IDs</dt>
                <dd>
                  Order: {order.shipment.providerOrderId ?? "—"} · Shipment:{" "}
                  {order.shipment.providerShipmentId ?? "—"}
                </dd>
              </div>
              {order.paymentMethod === "cod" ? (
                <div className="thrisus-checkout-line">
                  <dt>COD Expected vs Reported</dt>
                  <dd>
                    {formatInrFromPaise(order.shipment.codExpectedPaise)} expected /{" "}
                    {order.shipment.codReportedPaise !== null
                      ? formatInrFromPaise(order.shipment.codReportedPaise)
                      : "Unreported"}
                  </dd>
                </div>
              ) : null}
            </dl>
            {order.permissions.canDispatchShipment && order.shipment.awbNumber ? (
              <div className="thrisus-order-actions">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busyKey === "sync_tracking"}
                  onClick={handleSyncTracking}
                >
                  {busyKey === "sync_tracking"
                    ? "Syncing..."
                    : "Sync Live Shiprocket Tracking"}
                </Button>
              </div>
            ) : null}
          </div>
        ) : canDispatchPreConditions ? (
          <form onSubmit={handleShiprocketDispatch} style={{ display: "grid", gap: "0.75rem" }}>
            <p className="thrisus-address-card__lines" style={{ margin: 0 }}>
              Eligible for Shiprocket staging dispatch via T3.3. Provide measured parcel dimensions and weight below (or configure server defaults).
            </p>
            <div className="thrisus-shipping-pkg-grid">
              <div className="auth-field">
                <label htmlFor="det-pkg-w">Weight (g)</label>
                <input
                  id="det-pkg-w"
                  type="number"
                  value={pkgWeight}
                  onChange={(e) => setPkgWeight(e.target.value)}
                  placeholder="250"
                />
              </div>
              <div className="auth-field">
                <label htmlFor="det-pkg-l">Length (cm)</label>
                <input
                  id="det-pkg-l"
                  type="number"
                  step="0.1"
                  value={pkgLen}
                  onChange={(e) => setPkgLen(e.target.value)}
                  placeholder="18"
                />
              </div>
              <div className="auth-field">
                <label htmlFor="det-pkg-b">Breadth (cm)</label>
                <input
                  id="det-pkg-b"
                  type="number"
                  step="0.1"
                  value={pkgBreadth}
                  onChange={(e) => setPkgBreadth(e.target.value)}
                  placeholder="14"
                />
              </div>
              <div className="auth-field">
                <label htmlFor="det-pkg-h">Height (cm)</label>
                <input
                  id="det-pkg-h"
                  type="number"
                  step="0.1"
                  value={pkgHeight}
                  onChange={(e) => setPkgHeight(e.target.value)}
                  placeholder="6"
                />
              </div>
            </div>
            <div>
              <Button
                type="submit"
                variant="gold"
                disabled={busyKey === "dispatch" || !order.shiprocketConfigReady}
              >
                {busyKey === "dispatch"
                  ? "Creating Shipment..."
                  : "Initiate Shiprocket Dispatch"}
              </Button>
            </div>
          </form>
        ) : (
          <p className="thrisus-address-card__lines">
            No active shipment record yet.
          </p>
        )}
      </section>

      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="detail-actions-heading"
      >
        <h2 id="detail-actions-heading">Role-Authorized Order Actions</h2>
        <div style={{ display: "grid", gap: "1rem" }}>
          {order.permissions.canAdvanceProcessing &&
          order.orderStatus === "confirmed" ? (
            <div className="thrisus-order-actions">
              <Button
                type="button"
                variant="primary"
                disabled={busyKey !== null}
                onClick={() =>
                  runOrderAction(
                    "advance_processing",
                    undefined,
                    `Move order ${order.orderNumber} into fulfilment processing?`
                  )
                }
                data-testid="admin-action-advance-processing"
              >
                {busyKey === "advance_processing"
                  ? "Updating..."
                  : "Move to Fulfilment Processing"}
              </Button>
            </div>
          ) : null}

          {order.permissions.canAddNote ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runOrderAction("add_note", opsNote);
              }}
              className="thrisus-admin-inline-action"
            >
              <div className="auth-field" style={{ flex: 1 }}>
                <label htmlFor="admin-ops-note">
                  Internal Operational Note (Hidden from customer)
                </label>
                <input
                  id="admin-ops-note"
                  type="text"
                  maxLength={280}
                  value={opsNote}
                  onChange={(e) => setOpsNote(e.target.value)}
                  placeholder="Call summary, packing check, or verification note"
                  data-testid="admin-action-note-input"
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                disabled={busyKey !== null || opsNote.trim().length < 3}
                data-testid="admin-action-note-submit"
              >
                Save Internal Note
              </Button>
            </form>
          ) : null}

          {order.permissions.canEscalateRefundOrCancel ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runOrderAction(
                  "escalate_refund_or_cancel",
                  escalateReason,
                  `Escalate refund/cancellation review for ${order.orderNumber} to the Owner?`
                );
              }}
              className="thrisus-admin-inline-action"
            >
              <div className="auth-field" style={{ flex: 1 }}>
                <label htmlFor="admin-escalate-note">
                  Escalate Refund or Cancellation Review (Never triggers auto-refund)
                </label>
                <input
                  id="admin-escalate-note"
                  type="text"
                  maxLength={280}
                  value={escalateReason}
                  onChange={(e) => setEscalateReason(e.target.value)}
                  placeholder="Customer reason and ticket summary for Owner review"
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                disabled={busyKey !== null || escalateReason.trim().length < 5}
                data-testid="admin-action-escalate-submit"
              >
                Escalate to Owner
              </Button>
            </form>
          ) : null}

          {order.permissions.canCancelOrder &&
          ["draft", "pending_payment", "payment_failed", "confirmed", "processing"].includes(
            order.orderStatus
          ) ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runOrderAction(
                  "cancel_order",
                  cancelReason,
                  `Confirm cancelling pre-pickup order ${order.orderNumber}? Reserved/deducted stock will be restored; captured payments require manual refund reconciliation.`
                );
              }}
              className="thrisus-admin-inline-action"
            >
              <div className="auth-field" style={{ flex: 1 }}>
                <label htmlFor="admin-cancel-note">
                  Cancel Pre-Dispatch Order (Owner Only)
                </label>
                <input
                  id="admin-cancel-note"
                  type="text"
                  maxLength={280}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Reason visible on customer cancellation timeline"
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                disabled={busyKey !== null}
                data-testid="admin-action-cancel-submit"
              >
                Cancel Order
              </Button>
            </form>
          ) : null}
        </div>
      </section>

      <div className="thrisus-admin-detail-grid">
        <section
          className="auth-card thrisus-admin-card"
          aria-labelledby="detail-history-heading"
        >
          <h2 id="detail-history-heading">Order &amp; Notes Timeline</h2>
          <ol className="thrisus-order-timeline">
            {order.history.map((h) => (
              <li key={h.id}>
                <strong>
                  {h.toStatus}
                  {!h.isCustomerVisible ? " [Internal Staff Only]" : ""}
                </strong>
                {h.reasonCode ? <span> ({h.reasonCode})</span> : null}
                {h.note ? <span> — {h.note}</span> : null}
                <br />
                <span className="thrisus-address-card__lines">
                  {h.source} · {formatDateTime(h.createdAt)}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section
          className="auth-card thrisus-admin-card"
          aria-labelledby="detail-audit-heading"
        >
          <h2 id="detail-audit-heading">Audit &amp; Shipment Events</h2>
          {order.shipment && order.shipment.events.length > 0 ? (
            <ol className="thrisus-order-timeline">
              {order.shipment.events.map((ev) => (
                <li key={ev.id}>
                  <strong>
                    [{ev.source}] {ev.providerStatusLabel ?? ev.mappedStatus ?? "Event"}
                  </strong>
                  {ev.activity ? <span> — {ev.activity}</span> : null}
                  {ev.location ? <span> ({ev.location})</span> : null}
                  <br />
                  <span className="thrisus-address-card__lines">
                    {formatDateTime(ev.eventTimestamp ?? ev.createdAt)}
                  </span>
                </li>
              ))}
            </ol>
          ) : null}

          <ul className="thrisus-admin-audit-list" style={{ marginTop: "0.75rem" }}>
            {order.auditEvents.map((a) => (
              <li key={a.id}>
                <code>{a.action}</code> ({a.actorRole ?? "staff"}) ·{" "}
                {formatDateTime(a.createdAt)}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
