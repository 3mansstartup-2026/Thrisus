"use client";

import Link from "next/link";
import { useState } from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { Button } from "@/components/ui/Button";
import type {
  MonitoringAlertDTO,
  MonitoringAlertSeverity,
  MonitoringSnapshotDTO,
  SimulateAlertScenario,
} from "@/lib/observability/monitoring";

export interface AdminMonitoringWorkspaceProps {
  initialSnapshot: MonitoringSnapshotDTO;
  canSimulate: boolean;
}

function severityBadgeClass(severity: MonitoringAlertSeverity): string {
  if (severity === "critical") {
    return "thrisus-status-badge thrisus-status-badge--danger";
  }
  if (severity === "warning") {
    return "thrisus-status-badge thrisus-status-badge--warning";
  }
  return "thrisus-status-badge thrisus-status-badge--info";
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

export function AdminMonitoringWorkspace({
  initialSnapshot,
  canSimulate,
}: AdminMonitoringWorkspaceProps) {
  const [snapshot, setSnapshot] = useState<MonitoringSnapshotDTO>(initialSnapshot);
  const [refreshing, setRefreshing] = useState(false);
  const [simScenario, setSimScenario] =
    useState<SimulateAlertScenario>("staging_error");
  const [simulating, setSimulating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [simulationOutput, setSimulationOutput] = useState<string | null>(null);

  async function handleRefresh() {
    setRefreshing(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/monitoring", {
        method: "GET",
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        snapshot?: MonitoringSnapshotDTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.snapshot) {
        setErrorMsg(
          json.error?.message ?? "Unable to refresh monitoring telemetry right now."
        );
        return;
      }
      setSnapshot(json.snapshot);
    } catch {
      setErrorMsg("Network error refreshing operational monitoring.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSimulate() {
    if (!canSimulate) return;
    setSimulating(true);
    setErrorMsg(null);
    setSimulationOutput(null);
    try {
      const res = await fetch("/api/admin/monitoring/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario: simScenario,
          note: `Manual ${simScenario} verification from /admin/monitoring`,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        simulation?: {
          scenario: string;
          canaryRedacted: boolean;
          auditRecorded: boolean;
          emittedLog: Record<string, unknown>;
        };
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.simulation) {
        setErrorMsg(json.error?.message ?? "Monitoring simulation failed.");
        return;
      }
      setSimulationOutput(JSON.stringify(json.simulation, null, 2));
    } catch {
      setErrorMsg("Network error triggering staging simulation.");
    } finally {
      setSimulating(false);
    }
  }

  const { cards, integrations } = snapshot;

  return (
    <div className="thrisus-admin-stack" data-testid="admin-monitoring-workspace">
      <div className="thrisus-account-header">
        <div>
          <h1>Observability, Alerts &amp; Reconciliation</h1>
          <p className="auth-lead">
            Role-scoped Worker/provider health, active incident alerts, webhook failures,
            stale-order reconciliation, low-stock signals, and operational runbooks.
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={handleRefresh}
          disabled={refreshing}
          data-testid="monitoring-refresh-btn"
        >
          {refreshing ? "Refreshing..." : "Refresh Telemetry"}
        </Button>
      </div>

      {snapshot.isPreviewMode ? (
        <div
          className="auth-alert"
          role="status"
          data-testid="monitoring-preview-notice"
          style={{
            border: "1px solid rgba(180, 128, 36, 0.4)",
            background: "rgba(212, 168, 83, 0.14)",
          }}
        >
          <strong>Preview Mode ({snapshot.environment})</strong>
          <p style={{ margin: "0.25rem 0 0" }}>
            Live Supabase order, webhook, and stock metrics appear once staging
            Supabase environment variables are connected. Structured logging, integration
            checks, and runbooks remain active.
          </p>
        </div>
      ) : null}

      {errorMsg ? (
        <div
          className="auth-alert auth-alert-error"
          role="alert"
          data-testid="monitoring-error-banner"
        >
          {errorMsg}
        </div>
      ) : null}

      {/* 1. Integration & Observability Configuration Matrix */}
      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="monitoring-readiness-heading"
        data-testid="monitoring-readiness-section"
      >
        <h2 id="monitoring-readiness-heading">
          Runtime &amp; Provider Readiness ({snapshot.environment})
        </h2>
        <ul className="thrisus-admin-pill-list" style={{ marginTop: "0.75rem" }}>
          <li className="smoke-badge">
            Supabase: {integrations.supabaseConfigured ? "Configured" : "Preview/Unset"}
          </li>
          <li className="smoke-badge">
            Cloudinary: {integrations.cloudinaryConfigured ? "Configured" : "Unset"}
          </li>
          <li className="smoke-badge">
            Razorpay: {integrations.razorpayConfigured ? "Configured" : "Unset"}
          </li>
          <li className="smoke-badge">
            Razorpay Webhook:{" "}
            {integrations.razorpayWebhookConfigured ? "Configured" : "Unset"}
          </li>
          <li className="smoke-badge">
            Shiprocket: {integrations.shiprocketConfigured ? "Configured" : "Unset"}
          </li>
          <li className="smoke-badge">
            Shiprocket Webhook:{" "}
            {integrations.shiprocketWebhookConfigured ? "Configured" : "Unset"}
          </li>
          <li className="smoke-badge">
            External Alert Sink:{" "}
            {integrations.alertDestinationConfigured
              ? "Configured"
              : "Pending Client Input"}
          </li>
        </ul>
      </section>

      {/* 2. Role-Scoped Summary Cards */}
      <section
        className="thrisus-shipping-kpi-grid"
        aria-label="Operational monitoring KPIs"
        data-testid="monitoring-kpi-grid"
      >
        {cards.ordersTodayCount !== null ? (
          <article className="auth-card thrisus-admin-card">
            <h2 style={{ fontSize: "var(--thrisus-text-md)" }}>Orders Today</h2>
            <strong className="thrisus-kpi-value">{cards.ordersTodayCount}</strong>
            <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
              Paid: {cards.paidOrdersTodayCount ?? 0} · COD: {cards.codOrdersTodayCount ?? 0}
            </p>
          </article>
        ) : null}

        {cards.pendingPaymentsCount !== null ? (
          <article className="auth-card thrisus-admin-card">
            <h2 style={{ fontSize: "var(--thrisus-text-md)" }}>
              Pending / Failed Payments
            </h2>
            <strong className="thrisus-kpi-value">
              {cards.pendingPaymentsCount} / {cards.failedPaymentsCount ?? 0}
            </strong>
            <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
              Stale (&gt;15m) or flagged: {cards.stalePendingOrdersCount ?? 0}
            </p>
          </article>
        ) : null}

        {cards.awaitingDispatchCount !== null ? (
          <article className="auth-card thrisus-admin-card">
            <h2 style={{ fontSize: "var(--thrisus-text-md)" }}>Awaiting Dispatch</h2>
            <strong className="thrisus-kpi-value">{cards.awaitingDispatchCount}</strong>
            <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
              &gt;24h SLA delay: {cards.delayedDispatchSlaCount ?? 0}
            </p>
          </article>
        ) : null}

        {cards.exceptionOrRtoShipmentsCount !== null ? (
          <article className="auth-card thrisus-admin-card">
            <h2 style={{ fontSize: "var(--thrisus-text-md)" }}>
              Shipment Exceptions / Delays
            </h2>
            <strong className="thrisus-kpi-value">
              {cards.exceptionOrRtoShipmentsCount}
            </strong>
            <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
              Stale &gt;48h: {cards.delayedShipmentsCount ?? 0} · Recon/COD:{" "}
              {cards.shipmentReconciliationCount ?? 0}
            </p>
          </article>
        ) : null}

        {cards.failedWebhooksCount !== null ? (
          <article className="auth-card thrisus-admin-card">
            <h2 style={{ fontSize: "var(--thrisus-text-md)" }}>
              Webhook Failures / Out-of-Order
            </h2>
            <strong className="thrisus-kpi-value">{cards.failedWebhooksCount}</strong>
            <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
              Requires triage &amp; dedupe check
            </p>
          </article>
        ) : null}

        {cards.refundsAwaitingActionCount !== null ? (
          <article className="auth-card thrisus-admin-card">
            <h2 style={{ fontSize: "var(--thrisus-text-md)" }}>
              Refunds Awaiting Action
            </h2>
            <strong className="thrisus-kpi-value">
              {cards.refundsAwaitingActionCount}
            </strong>
            <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
              No silent auto-refunds enabled
            </p>
          </article>
        ) : null}

        <article className="auth-card thrisus-admin-card">
          <h2 style={{ fontSize: "var(--thrisus-text-md)" }}>Low / Zero Stock</h2>
          <strong className="thrisus-kpi-value">
            {cards.lowStockVariantsCount} / {cards.zeroStockVariantsCount}
          </strong>
          <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
            Variants at &lt;=3 units (0-stock highlighted)
          </p>
        </article>
      </section>

      {/* 3. Active Alerts & Named Owners */}
      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="active-alerts-heading"
        data-testid="monitoring-alerts-section"
      >
        <h2 id="active-alerts-heading">
          Active Alerts &amp; Escalation Ownership ({snapshot.alerts.length})
        </h2>
        <ul className="thrisus-shipping-list">
          {snapshot.alerts.map((alert: MonitoringAlertDTO) => (
            <li key={alert.id} className="auth-card">
              <div className="thrisus-unified-timeline__head">
                <strong>{alert.title}</strong>
                <span className={severityBadgeClass(alert.severity)}>
                  {alert.severity.toUpperCase()}
                </span>
              </div>
              <p className="auth-lead" style={{ margin: "0.35rem 0" }}>
                {alert.signal}
              </p>
              <p className="thrisus-address-card__lines" style={{ margin: 0 }}>
                <strong>Owner:</strong> {alert.owner.name} ({alert.owner.scope}) ·{" "}
                <strong>Threshold:</strong> {alert.threshold}
              </p>
              <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
                <strong>Initial Response:</strong> {alert.ackGuidance}
              </p>
              <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
                <strong>Runbook:</strong>{" "}
                <code className="thrisus-wrap-code">{alert.runbookAnchor}</code>
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* 4. Provider Webhook Failure Ledger (hidden for catalog_manager) */}
      {cards.failedWebhooksCount !== null ? (
        <section
          className="auth-card thrisus-admin-card"
          aria-labelledby="webhook-failures-heading"
          data-testid="monitoring-webhooks-section"
        >
          <h2 id="webhook-failures-heading">
            Provider Webhook Failure &amp; Reconciliation Ledger (
            {snapshot.failedWebhooks.length})
          </h2>
          {snapshot.failedWebhooks.length === 0 ? (
            <p className="auth-lead" style={{ marginBottom: 0 }}>
              No failed, quarantined, or reconciliation-flagged webhook receipts.
            </p>
          ) : (
            <ul className="thrisus-shipping-list">
              {snapshot.failedWebhooks.map((wh) => (
                <li key={wh.id} className="auth-card">
                  <div className="thrisus-unified-timeline__head">
                    <strong className="thrisus-wrap-code">
                      [{wh.provider.toUpperCase()}] {wh.eventType}
                    </strong>
                    <span className="thrisus-status-badge thrisus-status-badge--danger">
                      {wh.processingStatus}
                    </span>
                  </div>
                  <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
                    Event ID:{" "}
                    <code className="thrisus-wrap-code">{wh.providerEventId}</code> ·
                    Attempts: {wh.attemptCount} · Error Code:{" "}
                    <code className="thrisus-wrap-code">
                      {wh.safeErrorCode ?? "NONE"}
                    </code>
                  </p>
                  <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
                    Received: {formatTs(wh.receivedAt)}
                    {wh.orderId ? (
                      <>
                        {" "}
                        ·{" "}
                        <Link href={`/admin/orders/${wh.orderId}`}>
                          Inspect Order Reconciliation
                        </Link>
                      </>
                    ) : null}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {/* 5. Stale Orders & Reconciliation Queue */}
      {cards.stalePendingOrdersCount !== null ? (
        <section
          className="auth-card thrisus-admin-card"
          aria-labelledby="stale-orders-heading"
          data-testid="monitoring-stale-orders-section"
        >
          <div className="thrisus-unified-timeline__head">
            <h2 id="stale-orders-heading">
              Stale Orders &amp; Payment Reconciliation ({snapshot.staleOrders.length})
            </h2>
            <Link href="/admin/orders" className="smoke-action-link">
              Open Order Lookup
            </Link>
          </div>
          {snapshot.staleOrders.length === 0 ? (
            <p className="auth-lead" style={{ marginBottom: 0 }}>
              No stale pending payments (&gt;15m) or flagged reconciliation orders.
            </p>
          ) : (
            <ul className="thrisus-shipping-list">
              {snapshot.staleOrders.map((ord) => (
                <li key={ord.orderId} className="auth-card">
                  <div className="thrisus-unified-timeline__head">
                    <Link href={`/admin/orders/${ord.orderId}`}>
                      <strong className="thrisus-wrap-code">{ord.orderNumber}</strong>
                    </Link>
                    <span className="thrisus-status-badge thrisus-status-badge--warning">
                      {ord.status} / {ord.paymentStatus}
                    </span>
                  </div>
                  <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
                    {formatInrFromPaise(ord.totalPaise)} ({ord.paymentMethod.toUpperCase()}) ·
                    Age: {ord.ageMinutes}m · Flagged:{" "}
                    {ord.reconciliationReason ?? (ord.needsReconciliation ? "yes" : "stale")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {/* 6. Shipment Exceptions Summary */}
      {cards.exceptionOrRtoShipmentsCount !== null ? (
        <section
          className="auth-card thrisus-admin-card"
          aria-labelledby="shipment-exceptions-heading"
          data-testid="monitoring-shipments-section"
        >
          <div className="thrisus-unified-timeline__head">
            <h2 id="shipment-exceptions-heading">
              Shipment Exceptions, Delays &amp; COD Mismatches (
              {snapshot.shipmentExceptions.length})
            </h2>
            <Link href="/admin/shipping" className="smoke-action-link">
              Open Shiprocket Fulfilment
            </Link>
          </div>
          {snapshot.shipmentExceptions.length === 0 ? (
            <p className="auth-lead" style={{ marginBottom: 0 }}>
              No stale (&gt;48h), exception/RTO, or COD-mismatch shipments active.
            </p>
          ) : (
            <ul className="thrisus-shipping-list">
              {snapshot.shipmentExceptions.map((ship) => (
                <li key={ship.shipmentId} className="auth-card">
                  <div className="thrisus-unified-timeline__head">
                    <Link href={`/admin/orders/${ship.orderId}`}>
                      <strong className="thrisus-wrap-code">{ship.orderNumber}</strong>
                    </Link>
                    <span className="thrisus-status-badge thrisus-status-badge--warning">
                      {ship.status} · COD: {ship.codReconciliationStatus}
                    </span>
                  </div>
                  <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
                    AWB: {ship.awbLast4 ?? "Pending"} · Stale:{" "}
                    {ship.staleTracking ? "Yes (>48h)" : "No"} · Updated:{" "}
                    {formatTs(ship.updatedAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {/* 7. Low / Zero Stock Alerts */}
      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="low-stock-heading"
        data-testid="monitoring-stock-section"
      >
        <div className="thrisus-unified-timeline__head">
          <h2 id="low-stock-heading">
            Low &amp; Zero-Stock Variants ({snapshot.lowStockVariants.length})
          </h2>
          <Link href="/admin/operations" className="smoke-action-link">
            Open Operations Stock
          </Link>
        </div>
        {snapshot.lowStockVariants.length === 0 ? (
          <p className="auth-lead" style={{ marginBottom: 0 }}>
            All active inventory variants are above the low-stock threshold.
          </p>
        ) : (
          <ul className="thrisus-shipping-list">
            {snapshot.lowStockVariants.map((item) => (
              <li key={item.variantId} className="auth-card">
                <div className="thrisus-unified-timeline__head">
                  <strong className="thrisus-wrap-code">
                    {item.productTitle} ({item.sku})
                  </strong>
                  <span
                    className={
                      item.stockQuantity === 0
                        ? "thrisus-status-badge thrisus-status-badge--danger"
                        : "thrisus-status-badge thrisus-status-badge--warning"
                    }
                  >
                    Stock: {item.stockQuantity} · Reserved: {item.reservedQuantity}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 8. Owner-Only Non-Production Simulation & PII Redaction Canary Check */}
      {canSimulate ? (
        <section
          className="auth-card thrisus-admin-card"
          aria-labelledby="monitoring-simulate-heading"
          data-testid="monitoring-simulate-section"
        >
          <h2 id="monitoring-simulate-heading">
            Staging Observability &amp; Canary Redaction Check (Owner Only)
          </h2>
          <p className="auth-lead">
            Trigger a synthetic non-production event with PII/secret canaries to verify
            structured logging redaction and audit recording. Disabled in production.
          </p>
          <div className="thrisus-admin-inline-action">
            <div className="auth-field" style={{ flex: 1, marginBottom: 0 }}>
              <label htmlFor="sim-scenario">Simulation Scenario</label>
              <select
                id="sim-scenario"
                value={simScenario}
                onChange={(e) =>
                  setSimScenario(e.target.value as SimulateAlertScenario)
                }
                style={{ minHeight: "44px" }}
              >
                <option value="staging_error">Staging Worker 5xx Error</option>
                <option value="duplicate_webhook">Duplicate Webhook Simulation</option>
                <option value="provider_timeout">Provider Timeout Simulation</option>
              </select>
            </div>
            <Button
              type="button"
              onClick={handleSimulate}
              disabled={simulating}
              data-testid="monitoring-simulate-btn"
            >
              {simulating ? "Simulating..." : "Trigger Staging Verification"}
            </Button>
          </div>
          {simulationOutput ? (
            <pre
              className="thrisus-wrap-code"
              data-testid="monitoring-simulate-output"
              style={{
                marginTop: "0.75rem",
                padding: "0.75rem",
                background: "var(--thrisus-surface-soft)",
                border: "1px solid var(--thrisus-border-subtle)",
                overflowX: "auto",
                fontSize: "0.8rem",
              }}
            >
              {simulationOutput}
            </pre>
          ) : null}
        </section>
      ) : null}

      {/* 9. Pending Client Inputs & Operational Runbooks Reference */}
      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="monitoring-blockers-heading"
        data-testid="monitoring-blockers-section"
      >
        <h2 id="monitoring-blockers-heading">
          Pending Client Inputs &amp; Operational Runbooks
        </h2>
        <ul className="thrisus-shipping-list">
          {snapshot.pendingBlockers.map((blocker) => (
            <li key={blocker.id} className="auth-card">
              <strong>{blocker.title}</strong>
              <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
                {blocker.detail}
              </p>
            </li>
          ))}
        </ul>
        <p className="thrisus-address-card__lines" style={{ marginTop: "0.75rem", marginBottom: 0 }}>
          Full incident checklists, Razorpay/Shiprocket reconciliation procedures, and
          launch handover checklist live in{" "}
          <code className="thrisus-wrap-code">docs/T4.3-monitoring-runbooks.md</code>.
        </p>
      </section>
    </div>
  );
}
