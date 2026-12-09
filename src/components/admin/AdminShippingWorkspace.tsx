"use client";

import { useState } from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { Button } from "@/components/ui/Button";
import type {
  AdminShipmentRecordDTO,
  AdminShippingOverviewDTO,
  ShipmentBadgeTone,
} from "@/lib/shipping/types";

export interface AdminShippingWorkspaceProps {
  canFulfill: boolean;
  initialOverview: AdminShippingOverviewDTO;
}

function makeDispatchIdempotencyKey(orderId: string): string {
  const shortOrder = orderId.replace(/[^a-z0-9]/gi, "").slice(0, 12);
  const rand = Math.random().toString(36).slice(2, 10);
  return `shp-${shortOrder}-${Date.now()}-${rand}`;
}

function formatTs(iso: string | null): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function badgeClass(tone: ShipmentBadgeTone): string {
  if (tone === "success") return "thrisus-status-badge thrisus-status-badge--success";
  if (tone === "warning") return "thrisus-status-badge thrisus-status-badge--warning";
  if (tone === "danger") return "thrisus-status-badge thrisus-status-badge--danger";
  if (tone === "info") return "thrisus-status-badge thrisus-status-badge--info";
  return "thrisus-status-badge thrisus-status-badge--neutral";
}

export function AdminShippingWorkspace({
  canFulfill,
  initialOverview,
}: AdminShippingWorkspaceProps) {
  const [overview, setOverview] = useState<AdminShippingOverviewDTO>(initialOverview);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Explicit package dimension & weight fields (never silently invented)
  const [weightGrams, setWeightGrams] = useState("");
  const [lengthCm, setLengthCm] = useState("");
  const [breadthCm, setBreadthCm] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [allowReconcileRetry, setAllowReconcileRetry] = useState<Record<string, boolean>>({});
  const [reconcileNotes, setReconcileNotes] = useState<Record<string, string>>({});

  async function refreshOverview() {
    setBusyKey("refresh");
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/shipments/exceptions", {
        method: "GET",
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        overview?: AdminShippingOverviewDTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.overview) {
        setErrorMsg(json.error?.message ?? "Failed to load logistics overview.");
        return;
      }
      setOverview(json.overview);
    } catch {
      setErrorMsg("Network error refreshing shipping overview.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDispatch(
    orderId: string,
    orderNumber: string,
    allowReconcile = false
  ) {
    if (!canFulfill) return;

    const w = weightGrams.trim() ? Number.parseInt(weightGrams.trim(), 10) : undefined;
    const l = lengthCm.trim() ? Number.parseFloat(lengthCm.trim()) : undefined;
    const b = breadthCm.trim() ? Number.parseFloat(breadthCm.trim()) : undefined;
    const h = heightCm.trim() ? Number.parseFloat(heightCm.trim()) : undefined;

    const hasCustomPkg =
      w !== undefined || l !== undefined || b !== undefined || h !== undefined;

    if (hasCustomPkg && (!w || !l || !b || !h)) {
      setErrorMsg(
        "Provide all four package values (weight in grams plus length, breadth, height in cm) or configure approved server defaults."
      );
      return;
    }

    const confirmed = window.confirm(
      `Create Shiprocket staging shipment for order ${orderNumber}?`
    );
    if (!confirmed) return;

    setBusyKey(`dispatch-${orderId}`);
    setErrorMsg(null);
    setNotice(null);

    try {
      const res = await fetch("/api/admin/shipments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          idempotencyKey: makeDispatchIdempotencyKey(orderId),
          allowReconcile,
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
        duplicate?: boolean;
        shipment?: AdminShipmentRecordDTO;
        error?: { message?: string };
      };

      if (!res.ok || !json.ok) {
        setErrorMsg(json.error?.message ?? "Shipment dispatch failed.");
        await refreshOverview();
        return;
      }

      setNotice(
        json.duplicate
          ? `Order ${orderNumber} already has an active shipment (${json.shipment?.awbNumber ?? "pending AWB"}).`
          : `Dispatched order ${orderNumber} · Status: ${json.shipment?.statusLabel ?? "Created"}.`
      );
      await refreshOverview();
    } catch {
      setErrorMsg("Network error while dispatching shipment.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSyncOrReconcile(
    shipmentId: string,
    orderNumber: string,
    action: "sync_tracking" | "mark_reconciled"
  ) {
    if (!canFulfill) return;
    if (action === "mark_reconciled") {
      const ok = window.confirm(
        `Mark shipment for ${orderNumber} as reconciled by ops?`
      );
      if (!ok) return;
    }

    setBusyKey(`${action}-${shipmentId}`);
    setErrorMsg(null);
    setNotice(null);

    try {
      const res = await fetch(
        `/api/admin/shipments/${encodeURIComponent(shipmentId)}/sync`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            ...(action === "mark_reconciled" && reconcileNotes[shipmentId]?.trim()
              ? { note: reconcileNotes[shipmentId].trim() }
              : {}),
          }),
        }
      );
      const json = (await res.json()) as {
        ok: boolean;
        disposition?: string;
        error?: { message?: string };
      };

      if (!res.ok || !json.ok) {
        setErrorMsg(json.error?.message ?? "Unable to update shipment.");
        return;
      }

      setNotice(
        action === "mark_reconciled"
          ? `Marked ${orderNumber} as reconciled.`
          : `Synced tracking for ${orderNumber} (${json.disposition ?? "updated"}).`
      );
      await refreshOverview();
    } catch {
      setErrorMsg("Network error updating shipment.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="thrisus-admin-stack" data-testid="admin-shipping-workspace">
      <div className="thrisus-account-header">
        <div>
          <h1>Shiprocket Fulfilment &amp; Exceptions</h1>
          <p className="auth-lead">
            Stage shipments for eligible prepaid and COD orders, reconcile AWB or COD discrepancies, and review failed logistics callbacks.
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={busyKey === "refresh"}
          onClick={refreshOverview}
          data-testid="admin-shipping-refresh"
        >
          {busyKey === "refresh" ? "Refreshing..." : "Refresh Queue"}
        </Button>
      </div>

      {!overview.shiprocketConfigured || !overview.pickupLocationConfigured ? (
        <div
          className="auth-alert"
          role="status"
          data-testid="admin-shipping-config-notice"
          style={{
            border: "1px solid rgba(180, 128, 36, 0.45)",
            background: "rgba(212, 168, 83, 0.14)",
          }}
        >
          <strong>Staging Configuration Incomplete (Fail-Closed)</strong>
          <p style={{ margin: "0.25rem 0 0" }}>
            Live courier creation stays blocked until staging credentials (
            {overview.shiprocketConfigured ? "Configured" : "Pending"}) and approved warehouse pickup location (
            {overview.pickupLocationConfigured ? "Configured" : "Pending"}) are set on the server.
          </p>
        </div>
      ) : null}

      {notice ? (
        <div className="auth-alert auth-alert-success" role="status" data-testid="admin-shipping-notice">
          {notice}
        </div>
      ) : null}

      {errorMsg ? (
        <div className="auth-alert auth-alert-error" role="alert" data-testid="admin-shipping-error">
          {errorMsg}
        </div>
      ) : null}

      <section className="thrisus-shipping-kpi-grid" aria-label="Fulfilment metrics">
        <article className="auth-card thrisus-admin-card">
          <span className="thrisus-address-card__lines">Eligible Queue</span>
          <strong className="thrisus-kpi-value" data-testid="kpi-eligible-count">
            {overview.eligibleOrders.length}
          </strong>
        </article>
        <article className="auth-card thrisus-admin-card">
          <span className="thrisus-address-card__lines">Exceptions &amp; Reconciliation</span>
          <strong className="thrisus-kpi-value" data-testid="kpi-reconciliation-count">
            {overview.reconciliationShipments.length}
          </strong>
        </article>
        <article className="auth-card thrisus-admin-card">
          <span className="thrisus-address-card__lines">Failed / Quarantined Webhooks</span>
          <strong className="thrisus-kpi-value" data-testid="kpi-webhooks-count">
            {overview.failedWebhooks.length}
          </strong>
        </article>
        <article className="auth-card thrisus-admin-card">
          <span className="thrisus-address-card__lines">Stale Tracking (&gt;48h)</span>
          <strong className="thrisus-kpi-value" data-testid="kpi-stale-count">
            {overview.staleShipments.length}
          </strong>
        </article>
      </section>

      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="admin-dispatch-heading"
      >
        <h2 id="admin-dispatch-heading">Dispatch Eligible Confirmed Orders</h2>
        <p className="thrisus-address-card__lines">
          Package specifications are mandatory unless client-approved defaults are configured on the server ({overview.defaultPackageConfigured ? "Server defaults active" : "Enter measured box specs below"}).
        </p>

        {canFulfill ? (
          <div className="thrisus-shipping-pkg-grid" style={{ marginTop: "0.75rem" }}>
            <div className="auth-field">
              <label htmlFor="pkg-weight">Weight (grams)</label>
              <input
                id="pkg-weight"
                type="number"
                min={1}
                max={50000}
                value={weightGrams}
                onChange={(e) => setWeightGrams(e.target.value)}
                placeholder="e.g. 250"
              />
            </div>
            <div className="auth-field">
              <label htmlFor="pkg-length">Length (cm)</label>
              <input
                id="pkg-length"
                type="number"
                step="0.1"
                min={1}
                max={200}
                value={lengthCm}
                onChange={(e) => setLengthCm(e.target.value)}
                placeholder="e.g. 18"
              />
            </div>
            <div className="auth-field">
              <label htmlFor="pkg-breadth">Breadth (cm)</label>
              <input
                id="pkg-breadth"
                type="number"
                step="0.1"
                min={1}
                max={200}
                value={breadthCm}
                onChange={(e) => setBreadthCm(e.target.value)}
                placeholder="e.g. 14"
              />
            </div>
            <div className="auth-field">
              <label htmlFor="pkg-height">Height (cm)</label>
              <input
                id="pkg-height"
                type="number"
                step="0.1"
                min={1}
                max={200}
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="e.g. 6"
              />
            </div>
          </div>
        ) : (
          <p className="thrisus-address-card__lines">
            Read-only access: your role cannot initiate Shiprocket dispatch or reconciliation writes.
          </p>
        )}

        {overview.eligibleOrders.length === 0 ? (
          <p
            className="thrisus-address-card__lines"
            data-testid="empty-eligible-orders"
            style={{ marginTop: "1rem" }}
          >
            No confirmed prepaid or COD orders are currently awaiting initial shipment creation.
          </p>
        ) : (
          <ul className="thrisus-shipping-list" data-testid="eligible-orders-list">
            {overview.eligibleOrders.map((ord) => (
              <li key={ord.orderId} className="thrisus-shipping-item">
                <div className="thrisus-shipping-item__meta">
                  <strong>{ord.orderNumber}</strong>
                  <span className="thrisus-address-card__lines">
                    {ord.paymentMethod.toUpperCase()} · {ord.paymentStatus} ·{" "}
                    {formatInrFromPaise(ord.totalPaise)} · PIN {ord.postalCode} ({ord.city})
                  </span>
                </div>
                {canFulfill ? (
                  <Button
                    type="button"
                    variant="gold"
                    disabled={
                      busyKey === `dispatch-${ord.orderId}` ||
                      !overview.shiprocketConfigured ||
                      !overview.pickupLocationConfigured
                    }
                    onClick={() => handleDispatch(ord.orderId, ord.orderNumber, false)}
                    data-testid={`dispatch-btn-${ord.orderNumber}`}
                  >
                    {busyKey === `dispatch-${ord.orderId}`
                      ? "Creating Shipment..."
                      : "Create Shipment"}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="admin-reconcile-heading"
      >
        <h2 id="admin-reconcile-heading">Exceptions, COD Mismatches &amp; Reconciliation</h2>
        {overview.reconciliationShipments.length === 0 ? (
          <p className="thrisus-address-card__lines" data-testid="empty-reconcile-list">
            No active shipment exceptions, RTO holds, or COD discrepancies.
          </p>
        ) : (
          <ul className="thrisus-shipping-list" data-testid="reconciliation-shipments-list">
            {overview.reconciliationShipments.map((s) => (
              <li key={s.shipmentId} className="thrisus-shipping-item thrisus-shipping-item--stacked">
                <div className="thrisus-account-card__head">
                  <div>
                    <strong>{s.orderNumber}</strong>{" "}
                    <span className="thrisus-address-card__lines">
                      · AWB: <code>{s.awbNumber ?? "Unassigned"}</code>
                    </span>
                  </div>
                  <span className={badgeClass(s.statusTone)} role="status">
                    {s.statusLabel}
                  </span>
                </div>

                <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0" }}>
                  Reason: <strong>{s.reconciliationReason ?? s.lastErrorCode ?? "OPS_REVIEW"}</strong>
                  {s.lastErrorMessage ? ` — ${s.lastErrorMessage}` : ""}
                </p>

                {s.paymentMethod === "cod" ? (
                  <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0" }}>
                    COD Expected: <strong>{formatInrFromPaise(s.codExpectedPaise)}</strong> · Reported:{" "}
                    <strong>
                      {s.codReportedPaise !== null
                        ? formatInrFromPaise(s.codReportedPaise)
                        : "Unreported"}
                    </strong>{" "}
                    ({s.codReconciliationStatus})
                  </p>
                ) : null}

                {canFulfill ? (
                  <div className="thrisus-order-actions" style={{ marginTop: "0.5rem" }}>
                    {s.awbNumber ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busyKey === `sync_tracking-${s.shipmentId}`}
                        onClick={() =>
                          handleSyncOrReconcile(
                            s.shipmentId,
                            s.orderNumber,
                            "sync_tracking"
                          )
                        }
                      >
                        Sync Tracking
                      </Button>
                    ) : null}
                    {s.reconciliationReason === "CREATE_SHIPMENT_TIMEOUT" ? (
                      <label className="thrisus-checkbox-inline">
                        <input
                          type="checkbox"
                          checked={Boolean(allowReconcileRetry[s.shipmentId])}
                          onChange={(e) =>
                            setAllowReconcileRetry((prev) => ({
                              ...prev,
                              [s.shipmentId]: e.target.checked,
                            }))
                          }
                        />
                        <span>Verified not duplicated in Shiprocket</span>
                      </label>
                    ) : null}
                    {!s.awbNumber && s.reconciliationReason === "CREATE_SHIPMENT_TIMEOUT" ? (
                      <Button
                        type="button"
                        variant="primary"
                        disabled={
                          !allowReconcileRetry[s.shipmentId] ||
                          busyKey === `dispatch-${s.orderId}`
                        }
                        onClick={() => handleDispatch(s.orderId, s.orderNumber, true)}
                      >
                        Retry After Check
                      </Button>
                    ) : null}
                    <input
                      type="text"
                      aria-label={`Reconciliation note for ${s.orderNumber}`}
                      placeholder="Ops resolution note"
                      value={reconcileNotes[s.shipmentId] ?? ""}
                      onChange={(e) =>
                        setReconcileNotes((prev) => ({
                          ...prev,
                          [s.shipmentId]: e.target.value,
                        }))
                      }
                      className="thrisus-inline-note-input"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={busyKey === `mark_reconciled-${s.shipmentId}`}
                      onClick={() =>
                        handleSyncOrReconcile(
                          s.shipmentId,
                          s.orderNumber,
                          "mark_reconciled"
                        )
                      }
                    >
                      Mark Reconciled
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="admin-stale-heading"
      >
        <h2 id="admin-stale-heading">Stale Shipments (&gt;48 Hours Without Scan)</h2>
        {overview.staleShipments.length === 0 ? (
          <p className="thrisus-address-card__lines" data-testid="empty-stale-list">
            All active shipments have fresh tracking timestamps within 48 hours.
          </p>
        ) : (
          <ul className="thrisus-shipping-list">
            {overview.staleShipments.map((s) => (
              <li key={s.shipmentId} className="thrisus-shipping-item">
                <div>
                  <strong>{s.orderNumber}</strong> · {s.statusLabel} · Last update{" "}
                  {formatTs(s.latestEventAt ?? s.updatedAt)}
                </div>
                {canFulfill && s.awbNumber ? (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busyKey === `sync_tracking-${s.shipmentId}`}
                    onClick={() =>
                      handleSyncOrReconcile(s.shipmentId, s.orderNumber, "sync_tracking")
                    }
                  >
                    Poll Shiprocket
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="admin-webhooks-heading"
      >
        <h2 id="admin-webhooks-heading">Failed &amp; Quarantined Webhook Events</h2>
        {overview.failedWebhooks.length === 0 ? (
          <p className="thrisus-address-card__lines" data-testid="empty-webhooks-list">
            No failed or quarantined logistics webhook callbacks recorded.
          </p>
        ) : (
          <ul className="thrisus-shipping-list" data-testid="failed-webhooks-list">
            {overview.failedWebhooks.map((w) => (
              <li key={w.id} className="thrisus-shipping-item">
                <div style={{ minWidth: 0 }}>
                  <strong>{w.eventType}</strong> · {w.processingStatus}
                  <span className="thrisus-address-card__lines" style={{ display: "block" }}>
                    Code: {w.safeErrorCode ?? "NONE"} · Attempts: {w.attemptCount} · Received{" "}
                    {formatTs(w.receivedAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
