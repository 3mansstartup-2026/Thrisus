"use client";

import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";
import { AdminOrderDrawer } from "@/components/admin/AdminOrderDrawer";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import type { AdminOverviewSnapshotDTO } from "@/lib/admin/command-center-service";
import { ROLE_LABELS } from "@/lib/admin/permissions";
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
} from "@/lib/orders/state-machine";
import { getShipmentStatusMeta } from "@/lib/shipping/state-machine";
import type { StaffRole } from "@/types/database.types";

export interface AdminOverviewViewProps {
  snapshot: AdminOverviewSnapshotDTO;
  staffRole: StaffRole;
  displayName: string;
  headerAction?: ReactNode;
}

export function AdminOverviewView({
  snapshot,
  staffRole,
  displayName,
  headerAction,
}: AdminOverviewViewProps) {
  const [drawerOrderId, setDrawerOrderId] = useState<string | null>(null);

  const prepaidPct =
    snapshot.totalOrders > 0
      ? Math.round((snapshot.prepaidOrders / snapshot.totalOrders) * 100)
      : 0;
  const codPct =
    snapshot.totalOrders > 0 ? Math.max(0, 100 - prepaidPct) : 0;

  return (
    <div className="thrisus-cmd-overview" data-testid="admin-overview">
      <div className="thrisus-cmd-page-head">
        <div>
          <p className="thrisus-cmd-eyebrow">THRISHU’S ORNAMENTS Operations</p>
          <h1>Executive Overview</h1>
          <p className="thrisus-cmd-subtitle">
            Signed in as <strong>{displayName}</strong> ({ROLE_LABELS[staffRole]}).
            Live metrics queried from Supabase operational tables.
          </p>
        </div>
        {headerAction ??
          (snapshot.canViewOrders ? (
            <Link href="/admin/orders" className="thrisus-cmd-primary-btn">
              Open Orders &amp; Dispatch
            </Link>
          ) : null)}
      </div>

      {/* 4 KPI Cards */}
      <section className="thrisus-cmd-kpi-grid" aria-label="Key performance metrics">
        <article className="thrisus-cmd-kpi-card">
          <span className="thrisus-cmd-kpi-label">Gross Revenue</span>
          <strong className="thrisus-cmd-kpi-value thrisus-tabular">
            {formatInrFromPaise(snapshot.grossRevenuePaise)}
          </strong>
          <span className="thrisus-cmd-kpi-meta">
            Across {snapshot.totalOrders} recent order(s)
          </span>
        </article>

        <article className="thrisus-cmd-kpi-card">
          <span className="thrisus-cmd-kpi-label">Prepaid vs. COD</span>
          <strong className="thrisus-cmd-kpi-value thrisus-tabular">
            {snapshot.prepaidOrders} / {snapshot.codOrders}
          </strong>
          <span className="thrisus-cmd-kpi-meta">
            {prepaidPct}% Razorpay • {codPct}% Cash on Delivery
          </span>
        </article>

        <article className="thrisus-cmd-kpi-card">
          <span className="thrisus-cmd-kpi-label">Ready to Ship</span>
          <strong className="thrisus-cmd-kpi-value thrisus-tabular">
            {snapshot.ordersReadyToShip}
          </strong>
          <span className="thrisus-cmd-kpi-meta">
            Confirmed &amp; processing orders awaiting AWB
          </span>
        </article>

        <article className="thrisus-cmd-kpi-card">
          <span className="thrisus-cmd-kpi-label">Active SKUs</span>
          <strong className="thrisus-cmd-kpi-value thrisus-tabular">
            {snapshot.activeProducts}
          </strong>
          <span className="thrisus-cmd-kpi-meta">
            {snapshot.lowStockVariants} variant(s) low stock (&le; 5)
          </span>
        </article>
      </section>

      <div className="thrisus-cmd-split-grid">
        {/* Live Action Required Queue */}
        <section
          className="thrisus-cmd-panel"
          aria-labelledby="action-queue-heading"
        >
          <div className="thrisus-cmd-panel__head">
            <div>
              <h2 id="action-queue-heading">Action Required</h2>
              <p>Orders awaiting dispatch, reconciliation, or low-stock restock.</p>
            </div>
            <span className="thrisus-cmd-count-pill">
              {snapshot.actionQueue.length}
            </span>
          </div>

          {snapshot.actionQueue.length === 0 ? (
            <p className="thrisus-cmd-empty">
              All clear — no pending dispatch, reconciliation, or low-stock alerts.
            </p>
          ) : (
            <ul className="thrisus-cmd-queue-list">
              {snapshot.actionQueue.map((item) => (
                <li key={item.id} className="thrisus-cmd-queue-item">
                  <div>
                    <span
                      className={`thrisus-cmd-severity thrisus-cmd-severity--${item.severity}`}
                    >
                      {item.kind.replace("_", " ")}
                    </span>
                    <strong>{item.title}</strong>
                    <p>{item.subtitle}</p>
                  </div>
                  <Link href={item.href} className="thrisus-cmd-outline-btn">
                    Review ↗
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Orders Table */}
        <section
          className="thrisus-cmd-panel"
          aria-labelledby="recent-orders-heading"
        >
          <div className="thrisus-cmd-panel__head">
            <div>
              <h2 id="recent-orders-heading">Recent Orders</h2>
              <p>Latest confirmed &amp; in-flight customer orders.</p>
            </div>
            {snapshot.canViewOrders ? (
              <Link href="/admin/orders" className="thrisus-cmd-outline-btn">
                All Orders
              </Link>
            ) : null}
          </div>

          {!snapshot.canViewOrders ? (
            <p className="thrisus-cmd-empty">
              Order lookup is restricted for your current role.
            </p>
          ) : snapshot.recentOrders.length === 0 ? (
            <p className="thrisus-cmd-empty">
              No orders recorded in this environment yet.
            </p>
          ) : (
            <div className="thrisus-cmd-table-wrap">
              <table className="thrisus-cmd-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th>Shipping</th>
                    <th>Total</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.recentOrders.map((order) => {
                    const orderMeta = ORDER_STATUS_META[order.orderStatus] ?? {
                      label: order.orderStatus.replace(/_/g, " "),
                      tone: "neutral" as const,
                    };
                    const payMeta = PAYMENT_STATUS_META[order.paymentStatus] ?? {
                      label: order.paymentStatus.replace(/_/g, " "),
                      tone: "neutral" as const,
                    };
                    const shipMeta = order.shipmentStatus
                      ? getShipmentStatusMeta(order.shipmentStatus)
                      : null;
                    return (
                      <tr key={order.orderId}>
                        <td>
                          <strong>#{order.orderNumber}</strong>
                          <div className="thrisus-cmd-cell-sub">
                            {order.paymentMethod.toUpperCase()} • {payMeta.label}
                          </div>
                        </td>
                        <td>
                          <span>{order.maskedRecipient}</span>
                          <div className="thrisus-cmd-cell-sub">
                            {order.maskedPhone}
                          </div>
                        </td>
                        <td>
                          <span
                            className={`thrisus-status-badge thrisus-status-badge--${orderMeta.tone}`}
                          >
                            {orderMeta.label}
                          </span>
                        </td>
                        <td>
                          {shipMeta ? (
                            <span
                              className={`thrisus-status-badge thrisus-status-badge--${shipMeta.tone}`}
                            >
                              {shipMeta.label}
                            </span>
                          ) : (
                            <span className="thrisus-cmd-cell-sub">
                              {order.awbNumber ?? "Unassigned"}
                            </span>
                          )}
                        </td>
                        <td className="thrisus-tabular">
                          <strong>{formatInrFromPaise(order.totalPaise)}</strong>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="thrisus-cmd-outline-btn"
                            onClick={() => setDrawerOrderId(order.orderId)}
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {drawerOrderId ? (
        <AdminOrderDrawer
          orderId={drawerOrderId}
          onClose={() => setDrawerOrderId(null)}
        />
      ) : null}
    </div>
  );
}
