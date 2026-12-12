"use client";

import { useState } from "react";
import { AdminShippingWorkspace } from "@/components/admin/AdminShippingWorkspace";
import type { AdminShippingOverviewDTO } from "@/lib/shipping/types";

export interface AdminLogisticsWorkspaceProps {
  canFulfill: boolean;
  initialOverview: AdminShippingOverviewDTO;
}

export function AdminLogisticsWorkspace({
  canFulfill,
  initialOverview,
}: AdminLogisticsWorkspaceProps) {
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [batchWeightGrams, setBatchWeightGrams] = useState("250");
  const [batchLengthCm, setBatchLengthCm] = useState("18");
  const [batchBreadthCm, setBatchBreadthCm] = useState("14");
  const [batchHeightCm, setBatchHeightCm] = useState("6");
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);

  const inTransitCount = initialOverview.recentShipments.filter(
    (s) => s.status === "in_transit" || s.status === "pickup_scheduled"
  ).length;
  const exceptionCount =
    initialOverview.recentShipments.filter(
      (s) => s.status === "exception" || s.status === "rto"
    ).length + initialOverview.reconciliationShipments.length;
  const deliveredCount = initialOverview.recentShipments.filter(
    (s) => s.status === "delivered"
  ).length;

  async function handleBulkDispatch() {
    if (!canFulfill || selectedOrderIds.length === 0) return;
    setBatchBusy(true);
    setBatchError(null);
    setBatchNotice(null);

    let successCount = 0;
    let firstErr: string | null = null;

    for (const orderId of selectedOrderIds) {
      try {
        const res = await fetch("/api/admin/shipments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId,
            weightGrams: Number(batchWeightGrams),
            lengthCm: Number(batchLengthCm),
            breadthCm: Number(batchBreadthCm),
            heightCm: Number(batchHeightCm),
            idempotencyKey: `bulk-${orderId.slice(0, 12)}-${globalThis.crypto.randomUUID()}`,
          }),
        });
        const raw: unknown = await res.json();
        const json = raw as { ok?: boolean; error?: { message?: string } };
        if (res.ok && json.ok) {
          successCount += 1;
        } else if (!firstErr) {
          firstErr = json.error?.message ?? "Dispatch failed for selected order.";
        }
      } catch {
        if (!firstErr) firstErr = "Network error during bulk dispatch.";
      }
    }

    setBatchBusy(false);
    if (successCount > 0) {
      setBatchNotice(
        `Dispatched ${successCount} of ${selectedOrderIds.length} selected order(s). Refresh to view updated AWBs.`
      );
      setSelectedOrderIds([]);
    }
    if (firstErr) {
      setBatchError(firstErr);
    }
  }

  return (
    <div className="thrisus-logistics-page" data-testid="admin-logistics-workspace">
      <section className="thrisus-logistics-kpi-grid" aria-label="Shiprocket summary">
        <article className="thrisus-logistics-kpi-card">
          <span>Ready to Dispatch</span>
          <strong className="thrisus-tabular">
            {initialOverview.eligibleOrders.length}
          </strong>
        </article>
        <article className="thrisus-logistics-kpi-card">
          <span>In Transit / Pickup</span>
          <strong className="thrisus-tabular">{inTransitCount}</strong>
        </article>
        <article className="thrisus-logistics-kpi-card">
          <span>NDR / RTO / Recon</span>
          <strong className="thrisus-tabular">{exceptionCount}</strong>
        </article>
        <article className="thrisus-logistics-kpi-card">
          <span>Delivered</span>
          <strong className="thrisus-tabular">{deliveredCount}</strong>
        </article>
      </section>

      {canFulfill && initialOverview.eligibleOrders.length > 0 ? (
        <section
          className="thrisus-logistics-bulk-panel"
          aria-label="Bulk Shiprocket dispatch"
        >
          <div className="thrisus-logistics-bulk-head">
            <div>
              <h2>Ready-to-Dispatch Batch Queue</h2>
              <p>
                Select confirmed orders and confirm explicit parcel dimensions to
                generate Shiprocket AWBs in bulk.
              </p>
            </div>
            <button
              type="button"
              disabled={batchBusy || selectedOrderIds.length === 0}
              onClick={() => void handleBulkDispatch()}
              className="thrisus-logistics-primary-btn"
            >
              {batchBusy
                ? "Generating AWBs..."
                : `Bulk Dispatch (${selectedOrderIds.length})`}
            </button>
          </div>

          {batchError ? (
            <p className="auth-alert auth-alert-error" role="alert">
              {batchError}
            </p>
          ) : null}
          {batchNotice ? (
            <p className="auth-alert auth-alert-success" role="status">
              {batchNotice}
            </p>
          ) : null}

          <div className="thrisus-logistics-dims">
            <label>
              <span>Weight (g)</span>
              <input
                type="number"
                min={50}
                value={batchWeightGrams}
                onChange={(e) => setBatchWeightGrams(e.target.value)}
              />
            </label>
            <label>
              <span>Length (cm)</span>
              <input
                type="number"
                min={1}
                value={batchLengthCm}
                onChange={(e) => setBatchLengthCm(e.target.value)}
              />
            </label>
            <label>
              <span>Breadth (cm)</span>
              <input
                type="number"
                min={1}
                value={batchBreadthCm}
                onChange={(e) => setBatchBreadthCm(e.target.value)}
              />
            </label>
            <label>
              <span>Height (cm)</span>
              <input
                type="number"
                min={1}
                value={batchHeightCm}
                onChange={(e) => setBatchHeightCm(e.target.value)}
              />
            </label>
          </div>

          <ul className="thrisus-logistics-check-list">
            {initialOverview.eligibleOrders.map((ord) => (
              <li key={ord.orderId}>
                <label>
                  <input
                    type="checkbox"
                    checked={selectedOrderIds.includes(ord.orderId)}
                    onChange={(e) =>
                      setSelectedOrderIds((prev) =>
                        e.target.checked
                          ? [...prev, ord.orderId]
                          : prev.filter((id) => id !== ord.orderId)
                      )
                    }
                  />
                  <span>
                    <strong>#{ord.orderNumber}</strong> • {ord.city}, {ord.state}{" "}
                    ({ord.postalCode})
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <AdminShippingWorkspace
        canFulfill={canFulfill}
        initialOverview={initialOverview}
      />
    </div>
  );
}
