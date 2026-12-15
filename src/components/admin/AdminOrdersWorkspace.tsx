"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AdminOrderDrawer } from "@/components/admin/AdminOrderDrawer";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { Button } from "@/components/ui/Button";
import {
  ADMIN_ORDER_SEARCH_FIELDS,
  ORDER_FILTER_STATUSES,
  PAYMENT_FILTER_STATUSES,
  SHIPMENT_FILTER_STATUSES,
  type AdminOrderListResultDTO,
} from "@/lib/admin/order-operations-schemas";
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
} from "@/lib/orders/state-machine";
import { getShipmentStatusMeta } from "@/lib/shipping/state-machine";
import type { StaffRole } from "@/types/database.types";
import { isHighValueCodOrder } from "@/lib/orders/gst-invoice";

export interface AdminOrdersWorkspaceProps {
  initialResult: AdminOrderListResultDTO;
  staffRole: StaffRole;
  initialError?: string | null;
}

function formatDateTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function AdminOrdersWorkspace({
  initialResult,
  staffRole,
  initialError = null,
}: AdminOrdersWorkspaceProps) {
  const [result, setResult] = useState<AdminOrderListResultDTO>(initialResult);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);

  const [q, setQ] = useState("");
  const [searchField, setSearchField] =
    useState<(typeof ADMIN_ORDER_SEARCH_FIELDS)[number]>("all");
  const [orderStatus, setOrderStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [shipmentStatus, setShipmentStatus] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [reconciliationOnly, setReconciliationOnly] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState<"created_at" | "total_paise" | "status">(
    "created_at"
  );
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [pageSize, setPageSize] = useState(initialResult.pageSize || 20);
  const [activeTab, setActiveTab] = useState<
    "all" | "confirmed" | "processing" | "in_transit" | "delivered" | "recon"
  >("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [drawerOrderId, setDrawerOrderId] = useState<string | null>(null);

  async function fetchOrders(targetPage: number, overridePageSize?: number) {
    setLoading(true);
    setErrorMsg(null);

    const sp = new URLSearchParams();
    if (q.trim()) sp.set("q", q.trim());
    sp.set("searchField", searchField);
    if (orderStatus) sp.set("orderStatus", orderStatus);
    if (paymentStatus) sp.set("paymentStatus", paymentStatus);
    if (shipmentStatus) sp.set("shipmentStatus", shipmentStatus);
    if (paymentMethod) sp.set("paymentMethod", paymentMethod);
    if (reconciliationOnly) sp.set("reconciliationOnly", "true");
    if (dateFrom) sp.set("dateFrom", dateFrom);
    if (dateTo) sp.set("dateTo", dateTo);
    sp.set("sortBy", sortBy);
    sp.set("sortDir", sortDir);
    sp.set("page", String(targetPage));
    sp.set("pageSize", String(overridePageSize ?? pageSize));

    try {
      const res = await fetch(`/api/admin/orders?${sp.toString()}`, {
        method: "GET",
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        result?: AdminOrderListResultDTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.result) {
        setErrorMsg(
          json.error?.message ?? "Unable to load admin orders right now."
        );
        return;
      }
      setResult(json.result);
    } catch {
      setErrorMsg("Network error while querying admin orders.");
    } finally {
      setLoading(false);
    }
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    void fetchOrders(1);
  }

  function handleResetFilters() {
    setQ("");
    setSearchField("all");
    setOrderStatus("");
    setPaymentStatus("");
    setShipmentStatus("");
    setPaymentMethod("");
    setReconciliationOnly(false);
    setDateFrom("");
    setDateTo("");
    setSortBy("created_at");
    setSortDir("desc");
    setPageSize(20);
    setActiveTab("all");
    setSelectedIds([]);
    setErrorMsg(null);

    setLoading(true);
    void (async () => {
      try {
        const res = await fetch("/api/admin/orders?page=1&pageSize=20", {
          cache: "no-store",
        });
        const json = (await res.json()) as {
          ok: boolean;
          result?: AdminOrderListResultDTO;
        };
        if (json.ok && json.result) setResult(json.result);
      } catch {
        setErrorMsg("Unable to reset order list.");
      } finally {
        setLoading(false);
      }
    })();
  }

  return (
    <div className="thrisus-admin-stack" data-testid="admin-orders-workspace">
      <div className="thrisus-account-header">
        <div>
          <h1>Order Management &amp; Support Lookup</h1>
          <p className="auth-lead">
            Server-side paginated order search across orders, payments, and Shiprocket fulfilment. Search results mask full phone numbers until you open a specific order.
          </p>
        </div>
        <Link href="/admin/shipping" className="smoke-action-link">
          Open Shiprocket Exceptions
        </Link>
      </div>

      {staffRole === "support" ? (
        <div className="auth-alert" role="status" data-testid="admin-support-scope-notice">
          <strong>Support Lookup Scope</strong>
          <p style={{ margin: "0.25rem 0 0" }}>
            Read-only triage access: inspect order timelines, add internal support notes, and escalate cancellation or refund requests to the Owner.
          </p>
        </div>
      ) : null}

      {/* Quick Status Filter Tabs */}
      <div className="thrisus-cmd-tabs" role="tablist" aria-label="Order quick filters">
        {(
          [
            { id: "all", label: "All Orders" },
            { id: "confirmed", label: "Confirmed" },
            { id: "processing", label: "Ready to Ship" },
            { id: "in_transit", label: "In Transit" },
            { id: "delivered", label: "Delivered" },
            { id: "recon", label: "Reconciliation" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`thrisus-cmd-tab${
              activeTab === tab.id ? " thrisus-cmd-tab--active" : ""
            }`}
            onClick={() => {
              setActiveTab(tab.id);
              const nextOrderStatus =
                tab.id === "confirmed" || tab.id === "processing" || tab.id === "delivered"
                  ? tab.id
                  : "";
              const nextShipStatus = tab.id === "in_transit" ? "in_transit" : "";
              const nextRecon = tab.id === "recon";
              setOrderStatus(nextOrderStatus);
              setShipmentStatus(nextShipStatus);
              setReconciliationOnly(nextRecon);
              const sp = new URLSearchParams();
              if (q.trim()) sp.set("q", q.trim());
              sp.set("searchField", searchField);
              if (nextOrderStatus) sp.set("orderStatus", nextOrderStatus);
              if (nextShipStatus) sp.set("shipmentStatus", nextShipStatus);
              if (nextRecon) sp.set("reconciliationOnly", "true");
              sp.set("page", "1");
              sp.set("pageSize", String(pageSize));
              setLoading(true);
              void fetch(`/api/admin/orders?${sp.toString()}`, { cache: "no-store" })
                .then((r) => r.json())
                .then((raw: unknown) => {
                  const json = raw as {
                    ok?: boolean;
                    result?: AdminOrderListResultDTO;
                  };
                  if (json.ok && json.result) setResult(json.result);
                })
                .finally(() => setLoading(false));
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {selectedIds.length > 0 ? (
        <div className="thrisus-cmd-bulk-bar" role="status">
          <span>
            <strong>{selectedIds.length}</strong> order(s) selected for triage
          </span>
          <button
            type="button"
            className="thrisus-cmd-outline-btn"
            onClick={() => setSelectedIds([])}
          >
            Clear Selection
          </button>
        </div>
      ) : null}

      {result.isPreviewMode ? (
        <div
          className="auth-alert"
          role="status"
          data-testid="admin-orders-preview-notice"
          style={{
            border: "1px solid rgba(180, 128, 36, 0.4)",
            background: "rgba(212, 168, 83, 0.14)",
          }}
        >
          <strong>Preview Storefront Mode</strong>
          <p style={{ margin: "0.25rem 0 0" }}>
            Live Supabase order queries activate once staging Supabase keys are connected. Search filters and validation remain active.
          </p>
        </div>
      ) : null}

      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="admin-order-filters-heading"
      >
        <h2 id="admin-order-filters-heading">Search &amp; Filter Orders</h2>
        <form onSubmit={handleSearchSubmit} className="thrisus-admin-filter-form">
          <div className="thrisus-admin-filter-grid">
            <div className="auth-field">
              <label htmlFor="ord-search-q">Order #, PIN, or Phone Last 4</label>
              <input
                id="ord-search-q"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="e.g. TH-20270105, 600001, 3210"
                data-testid="admin-orders-search-input"
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ord-search-field">Search Target</label>
              <select
                id="ord-search-field"
                value={searchField}
                onChange={(e) =>
                  setSearchField(
                    e.target.value as (typeof ADMIN_ORDER_SEARCH_FIELDS)[number]
                  )
                }
              >
                <option value="all">Auto (Order # / PIN / Last 4)</option>
                <option value="order_number">Order Number</option>
                <option value="postal_code">Delivery PIN Code</option>
                <option value="phone_last4">Customer Phone Suffix</option>
              </select>
            </div>

            <div className="auth-field">
              <label htmlFor="ord-filter-status">Order Status</label>
              <select
                id="ord-filter-status"
                value={orderStatus}
                onChange={(e) => setOrderStatus(e.target.value)}
                data-testid="admin-filter-order-status"
              >
                <option value="">All Order States</option>
                {ORDER_FILTER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {ORDER_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="auth-field">
              <label htmlFor="ord-filter-payment">Payment Status</label>
              <select
                id="ord-filter-payment"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                data-testid="admin-filter-payment-status"
              >
                <option value="">All Payment States</option>
                {PAYMENT_FILTER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {PAYMENT_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="auth-field">
              <label htmlFor="ord-filter-shipment">Shipment Status</label>
              <select
                id="ord-filter-shipment"
                value={shipmentStatus}
                onChange={(e) => setShipmentStatus(e.target.value)}
                data-testid="admin-filter-shipment-status"
              >
                <option value="">All Fulfilment States</option>
                {SHIPMENT_FILTER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st === "unassigned"
                      ? "No Shipment Record"
                      : getShipmentStatusMeta(st).label}
                  </option>
                ))}
              </select>
            </div>

            <div className="auth-field">
              <label htmlFor="ord-filter-method">Payment Method</label>
              <select
                id="ord-filter-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="">Prepaid &amp; COD</option>
                <option value="prepaid">Razorpay Prepaid</option>
                <option value="cod">Cash on Delivery (COD)</option>
              </select>
            </div>

            <div className="auth-field">
              <label htmlFor="ord-filter-from">From Date</label>
              <input
                id="ord-filter-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ord-filter-to">To Date</label>
              <input
                id="ord-filter-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
          </div>

          <div className="thrisus-order-actions" style={{ marginTop: "0.75rem" }}>
            <label className="thrisus-checkbox-inline">
              <input
                type="checkbox"
                checked={reconciliationOnly}
                onChange={(e) => setReconciliationOnly(e.target.checked)}
              />
              <span>Needs review / escalated only</span>
            </label>

            <div className="auth-field" style={{ minWidth: "9.5rem" }}>
              <label htmlFor="ord-sort-by" className="thrisus-sr-only">
                Sort field
              </label>
              <select
                id="ord-sort-by"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as "created_at" | "total_paise" | "status"
                  )
                }
              >
                <option value="created_at">Sort: Order Date</option>
                <option value="total_paise">Sort: Order Total</option>
                <option value="status">Sort: Order Status</option>
              </select>
            </div>

            <div className="auth-field" style={{ minWidth: "7.5rem" }}>
              <label htmlFor="ord-sort-dir" className="thrisus-sr-only">
                Sort direction
              </label>
              <select
                id="ord-sort-dir"
                value={sortDir}
                onChange={(e) => setSortDir(e.target.value as "asc" | "desc")}
              >
                <option value="desc">Newest / High</option>
                <option value="asc">Oldest / Low</option>
              </select>
            </div>

            <div className="auth-field" style={{ minWidth: "7rem" }}>
              <label htmlFor="ord-page-size" className="thrisus-sr-only">
                Rows per page
              </label>
              <select
                id="ord-page-size"
                value={pageSize}
                onChange={(e) => {
                  const next = Number.parseInt(e.target.value, 10);
                  setPageSize(next);
                  void fetchOrders(1, next);
                }}
              >
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={loading}
              data-testid="admin-orders-search-submit"
            >
              {loading ? "Searching..." : "Apply Filters"}
            </Button>

            <Button
              type="button"
              variant="secondary"
              disabled={loading}
              onClick={handleResetFilters}
            >
              Reset
            </Button>
          </div>
        </form>
      </section>

      {errorMsg ? (
        <div
          className="auth-alert auth-alert-error"
          role="alert"
          data-testid="admin-orders-error"
        >
          <strong>Search Failed</strong>
          <p style={{ margin: "0.25rem 0 0.5rem" }}>{errorMsg}</p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => fetchOrders(result.page)}
          >
            Retry Search
          </Button>
        </div>
      ) : null}

      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="admin-orders-results-heading"
        aria-busy={loading}
      >
        <div className="thrisus-account-card__head">
          <h2 id="admin-orders-results-heading">
            Orders ({result.totalCount})
          </h2>
          <span className="thrisus-address-card__lines" role="status">
            Page {result.page} of {Math.max(1, result.totalPages)}
          </span>
        </div>

        {loading && result.orders.length === 0 ? (
          <p className="thrisus-address-card__lines" role="status">
            Loading orders from server...
          </p>
        ) : result.orders.length === 0 ? (
          <p
            className="thrisus-address-card__lines"
            data-testid="admin-orders-empty"
          >
            No orders matched the selected search and filter criteria.
          </p>
        ) : (
          <>
            {/* Mobile-first stacked order cards (< 900px) */}
            <ul className="thrisus-shipping-list thrisus-admin-orders-cards">
              {result.orders.map((ord) => {
                const oMeta = ORDER_STATUS_META[ord.orderStatus] ?? {
                  label: ord.orderStatus,
                  tone: "neutral" as const,
                };
                const pMeta = PAYMENT_STATUS_META[ord.paymentStatus] ?? {
                  label: ord.paymentStatus,
                  tone: "neutral" as const,
                };
                const sMeta = ord.shipmentStatus
                  ? getShipmentStatusMeta(ord.shipmentStatus)
                  : null;
                return (
                  <li
                    key={ord.orderId}
                    className="thrisus-shipping-item thrisus-shipping-item--stacked"
                    data-testid={`admin-order-card-${ord.orderNumber}`}
                  >
                    <div className="thrisus-account-card__head">
                      <div>
                        <strong className="thrisus-order-number">
                          {ord.orderNumber}
                        </strong>
                        <p className="thrisus-address-card__lines">
                          {formatDateTime(ord.createdAt)} · {ord.itemCount} item(s)
                        </p>
                      </div>
                      <strong className="thrisus-tabular">
                        {formatInrFromPaise(ord.totalPaise)}
                      </strong>
                    </div>

                    <p className="thrisus-address-card__lines" style={{ margin: 0 }}>
                      {ord.maskedRecipient} ({ord.maskedPhone}) · {ord.city} PIN{" "}
                      {ord.postalCode}
                    </p>

                    <div className="thrisus-order-badges">
                      <span
                        className={`thrisus-status-badge thrisus-status-badge--${oMeta.tone}`}
                      >
                        Order: {oMeta.label}
                      </span>
                      <span
                        className={`thrisus-status-badge thrisus-status-badge--${pMeta.tone}`}
                      >
                        {ord.paymentMethod.toUpperCase()}: {pMeta.label}
                      </span>
                      {isHighValueCodOrder({
                        paymentMethod: ord.paymentMethod,
                        paymentStatus: ord.paymentStatus,
                        totalPaise: ord.totalPaise,
                      }) ? (
                        <span
                          className="thrisus-status-badge thrisus-status-badge--warning"
                          data-testid={`admin-cod-risk-badge-${ord.orderNumber}`}
                        >
                          Verify COD via Call / WhatsApp
                        </span>
                      ) : null}
                      <span
                        className={`thrisus-status-badge thrisus-status-badge--${
                          sMeta?.tone ?? "neutral"
                        }`}
                      >
                        {sMeta ? sMeta.label : "No Shipment"}
                      </span>
                      {ord.needsReconciliation ? (
                        <span className="thrisus-status-badge thrisus-status-badge--warning">
                          Needs Review
                        </span>
                      ) : null}
                    </div>

                    <div className="thrisus-cmd-row-actions">
                      <button
                        type="button"
                        className="thrisus-cmd-outline-btn"
                        onClick={() => setDrawerOrderId(ord.orderId)}
                      >
                        Quick Inspect
                      </button>
                      <Link
                        href={`/admin/orders/${encodeURIComponent(ord.orderId)}`}
                        className="smoke-action-link"
                      >
                        Inspect Order Details
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Desktop table view (>= 900px) */}
            <div className="thrisus-admin-table-wrap thrisus-admin-orders-desktop-table">
              <table className="thrisus-admin-table">
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        aria-label="Select all orders on this page"
                        checked={
                          result.orders.length > 0 &&
                          result.orders.every((o) => selectedIds.includes(o.orderId))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds(result.orders.map((o) => o.orderId));
                          } else {
                            setSelectedIds([]);
                          }
                        }}
                      />
                    </th>
                    <th>Order # &amp; Date</th>
                    <th>Customer (Masked)</th>
                    <th>Order Status</th>
                    <th>Payment</th>
                    <th>Fulfilment / AWB</th>
                    <th>Total</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {result.orders.map((ord) => {
                    const oMeta = ORDER_STATUS_META[ord.orderStatus] ?? {
                      label: ord.orderStatus,
                      tone: "neutral" as const,
                    };
                    const pMeta = PAYMENT_STATUS_META[ord.paymentStatus] ?? {
                      label: ord.paymentStatus,
                      tone: "neutral" as const,
                    };
                    const sMeta = ord.shipmentStatus
                      ? getShipmentStatusMeta(ord.shipmentStatus)
                      : null;
                    return (
                      <tr key={ord.orderId}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select order ${ord.orderNumber}`}
                            checked={selectedIds.includes(ord.orderId)}
                            onChange={(e) => {
                              setSelectedIds((prev) =>
                                e.target.checked
                                  ? [...prev, ord.orderId]
                                  : prev.filter((id) => id !== ord.orderId)
                              );
                            }}
                          />
                        </td>
                        <td>
                          <strong>{ord.orderNumber}</strong>
                          <br />
                          <span className="thrisus-address-card__lines">
                            {formatDateTime(ord.createdAt)} · {ord.itemCount} item(s)
                          </span>
                        </td>
                        <td>
                          {ord.maskedRecipient}
                          <br />
                          <span className="thrisus-address-card__lines">
                            {ord.maskedPhone} · {ord.postalCode}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`thrisus-status-badge thrisus-status-badge--${oMeta.tone}`}
                          >
                            {oMeta.label}
                          </span>
                          {ord.needsReconciliation ? (
                            <span
                              className="thrisus-status-badge thrisus-status-badge--warning"
                              style={{ marginTop: "0.25rem" }}
                            >
                              Needs Review
                            </span>
                          ) : null}
                          {isHighValueCodOrder({
                            paymentMethod: ord.paymentMethod,
                            paymentStatus: ord.paymentStatus,
                            totalPaise: ord.totalPaise,
                          }) ? (
                            <span
                              className="thrisus-status-badge thrisus-status-badge--warning"
                              style={{ marginTop: "0.25rem" }}
                              data-testid={`admin-cod-risk-badge-${ord.orderNumber}`}
                            >
                              Verify COD via Call / WhatsApp
                            </span>
                          ) : null}
                        </td>
                        <td>
                          <span
                            className={`thrisus-status-badge thrisus-status-badge--${pMeta.tone}`}
                          >
                            {ord.paymentMethod.toUpperCase()} · {pMeta.label}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`thrisus-status-badge thrisus-status-badge--${
                              sMeta?.tone ?? "neutral"
                            }`}
                          >
                            {sMeta ? sMeta.label : "No Shipment"}
                          </span>
                          {ord.awbNumber ? (
                            <div className="thrisus-address-card__lines">
                              <code>{ord.awbNumber}</code>
                            </div>
                          ) : null}
                        </td>
                        <td className="thrisus-tabular">
                          <strong>{formatInrFromPaise(ord.totalPaise)}</strong>
                        </td>
                        <td>
                          <div className="thrisus-cmd-row-actions">
                            <button
                              type="button"
                              className="thrisus-cmd-outline-btn"
                              onClick={() => setDrawerOrderId(ord.orderId)}
                            >
                              Inspect
                            </button>
                            <Link
                              href={`/admin/orders/${encodeURIComponent(ord.orderId)}`}
                              className="smoke-action-link"
                            >
                              Details
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="thrisus-order-actions" style={{ marginTop: "1rem" }}>
              <Button
                type="button"
                variant="secondary"
                disabled={loading || result.page <= 1}
                onClick={() => fetchOrders(result.page - 1)}
              >
                Previous Page
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={
                  loading ||
                  result.totalPages === 0 ||
                  result.page >= result.totalPages
                }
                onClick={() => fetchOrders(result.page + 1)}
              >
                Next Page
              </Button>
            </div>
          </>
        )}
      </section>

      {drawerOrderId ? (
        <AdminOrderDrawer
          orderId={drawerOrderId}
          onClose={() => setDrawerOrderId(null)}
          onOrderMutated={() => void fetchOrders(result.page)}
        />
      ) : null}
    </div>
  );
}
