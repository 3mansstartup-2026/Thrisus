"use client";

import { useEffect, useState } from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { Button } from "@/components/ui/Button";
import { ShipmentTrackingCard } from "@/components/orders/ShipmentTrackingCard";
import { buildUnifiedCustomerOrderTimeline } from "@/lib/shipping/timeline";
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
} from "@/lib/orders/state-machine";
import type {
  OrderDTO,
  RazorpayClientCheckoutOrderDTO,
} from "@/lib/orders/types";
import { loadRazorpayCheckoutScript } from "@/lib/payments/browser-checkout";

export interface OrderConfirmationViewProps {
  initialOrder: OrderDTO;
  isAuthenticated: boolean;
}

export function OrderConfirmationView({
  initialOrder,
  isAuthenticated,
}: OrderConfirmationViewProps) {
  const [order, setOrder] = useState<OrderDTO>(initialOrder);
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewOrder, setPreviewOrder] =
    useState<RazorpayClientCheckoutOrderDTO | null>(null);

  const orderMeta = ORDER_STATUS_META[order.status];
  const payMeta = PAYMENT_STATUS_META[order.paymentStatus];

  const refreshOrderStatus = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        order?: OrderDTO;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok || !data.order) {
        setErrorMsg(data.error?.message ?? "Unable to refresh order status.");
        return;
      }
      setOrder(data.order);
    } catch {
      setErrorMsg("Network error while refreshing order status.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (order.status !== "pending_payment") return;
    let attempts = 0;
    const timer = window.setInterval(async () => {
      attempts += 1;
      if (attempts > 6) {
        window.clearInterval(timer);
        return;
      }
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { ok?: boolean; order?: OrderDTO };
        if (data.ok && data.order) {
          setOrder(data.order);
          if (data.order.status !== "pending_payment") {
            window.clearInterval(timer);
          }
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [order.id, order.status]);

  const verifyWithServer = async (payload: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => {
    setVerifying(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/payments/razorpay/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          razorpayOrderId: payload.razorpayOrderId,
          razorpayPaymentId: payload.razorpayPaymentId,
          razorpaySignature: payload.razorpaySignature,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        order?: OrderDTO;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok || !data.order) {
        setErrorMsg(
          data.error?.message ?? "Payment signature verification failed."
        );
        return;
      }
      setOrder(data.order);
      setPreviewOrder(null);
      window.dispatchEvent(
        new CustomEvent("thrisus:cart-updated", { detail: { totalQuantity: 0 } })
      );
    } catch {
      setErrorMsg("Network error while verifying payment with THRISUS server.");
    } finally {
      setVerifying(false);
    }
  };

  const reportFailure = async (params: {
    razorpayOrderId?: string;
    reason: "cancelled" | "failed" | "timeout";
    errorCode?: string;
    errorDescription?: string;
  }) => {
    setBusy(true);
    try {
      const res = await fetch("/api/payments/razorpay/fail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          ...params,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        order?: OrderDTO;
        error?: { message?: string };
      };
      if (res.ok && data.ok && data.order) {
        setOrder(data.order);
      }
      setPreviewOrder(null);
    } catch {
      setErrorMsg("Unable to record payment failure state.");
    } finally {
      setBusy(false);
    }
  };

  const handleLaunchOrRetryRazorpay = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        razorpayOrder?: RazorpayClientCheckoutOrderDTO;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok || !data.razorpayOrder) {
        setErrorMsg(
          data.error?.message ?? "Unable to initialize Razorpay payment."
        );
        return;
      }

      const rzpOrder = data.razorpayOrder;
      if (rzpOrder.isPreviewMode) {
        setPreviewOrder(rzpOrder);
        return;
      }

      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        setErrorMsg(
          "Unable to load Razorpay Checkout in your browser. Please retry."
        );
        return;
      }

      const instance = new window.Razorpay({
        key: rzpOrder.keyId,
        amount: rzpOrder.amountPaise,
        currency: rzpOrder.currency,
        name: "THRISUS Royal Adornments",
        description: `Order ${rzpOrder.orderNumber}`,
        order_id: rzpOrder.razorpayOrderId,
        prefill: {
          name: rzpOrder.prefillName,
          contact: rzpOrder.prefillContact,
        },
        theme: { color: "#431866" },
        handler: (response) => {
          void verifyWithServer({
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          });
        },
        modal: {
          ondismiss: () => {
            void reportFailure({
              razorpayOrderId: rzpOrder.razorpayOrderId,
              reason: "cancelled",
            });
          },
        },
      });

      instance.on("payment.failed", (resp) => {
        void reportFailure({
          razorpayOrderId: rzpOrder.razorpayOrderId,
          reason: "failed",
          errorCode: resp.error?.code ?? "payment_failed",
          errorDescription: resp.error?.description,
        });
      });

      instance.open();
    } catch {
      setErrorMsg("Network error while launching Razorpay checkout.");
    } finally {
      setBusy(false);
    }
  };

  const handlePreviewSimulateSuccess = async () => {
    if (!previewOrder) return;
    setVerifying(true);
    setErrorMsg(null);
    try {
      const paymentId = `pay_preview_${globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`;
      const signRes = await fetch("/api/payments/razorpay/preview-sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          razorpayOrderId: previewOrder.razorpayOrderId,
          razorpayPaymentId: paymentId,
        }),
      });
      const signData = (await signRes.json()) as {
        ok?: boolean;
        razorpaySignature?: string;
        error?: { message?: string };
      };
      if (!signRes.ok || !signData.ok || !signData.razorpaySignature) {
        setErrorMsg(
          signData.error?.message ?? "Unable to sign preview test payment."
        );
        setVerifying(false);
        return;
      }
      await verifyWithServer({
        razorpayOrderId: previewOrder.razorpayOrderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: signData.razorpaySignature,
      });
    } catch {
      setErrorMsg("Network error during preview payment verification.");
      setVerifying(false);
    }
  };

  const latestPayment = order.payments[0] ?? null;

  return (
    <div className="thrisus-checkout-page">
      <div className="thrisus-account-header">
        <div>
          <h1>
            {order.status === "confirmed"
              ? "Order Confirmed"
              : order.status === "payment_failed"
              ? "Payment Incomplete"
              : "Order Status"}
          </h1>
          <p className="auth-lead">
            Order <strong className="thrisus-order-number">{order.orderNumber}</strong> • Placed{" "}
            {new Date(order.createdAt).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </div>
        <span
          className={`thrisus-status-badge thrisus-status-badge--${orderMeta.tone}`}
          data-testid="order-status-badge"
        >
          {orderMeta.label}
        </span>
      </div>

      {verifying ? (
        <div
          className="auth-card thrisus-status-panel thrisus-status-panel--pending"
          role="status"
          aria-live="polite"
          data-testid="order-payment-verifying"
        >
          <strong>Verifying payment with THRISUS server...</strong>
          <p style={{ margin: "0.375rem 0 0" }}>
            Please wait while we verify your Razorpay signature and payment capture status. Do not refresh or close this window.
          </p>
        </div>
      ) : order.status === "confirmed" ? (
        <div
          className="auth-alert auth-alert-success"
          role="status"
          aria-live="polite"
          data-testid="order-confirmed-banner"
        >
          <strong>
            {order.paymentMethod === "cod"
              ? "Cash on Delivery Order Confirmed"
              : "Prepaid Payment Verified & Order Confirmed"}
          </strong>
          <p style={{ margin: "0.375rem 0 0" }}>
            {order.paymentMethod === "cod"
              ? `Keep ${formatInrFromPaise(order.totalPaise)} ready in cash/UPI on delivery. Your order is queued for fulfilment.`
              : `Your Razorpay payment of ${formatInrFromPaise(order.totalPaise)} is verified and captured. Your order is queued for fulfilment.`}
          </p>
        </div>
      ) : order.status === "pending_payment" ? (
        <div
          className="auth-card thrisus-status-panel thrisus-status-panel--pending"
          role="status"
          aria-live="polite"
          data-testid="order-pending-banner"
        >
          <strong>
            {order.paymentStatus === "authorized"
              ? "Payment Authorized — Awaiting Capture Confirmation"
              : "Awaiting Server Payment Confirmation"}
          </strong>
          <p style={{ margin: "0.375rem 0 0.75rem" }}>
            We never mark an order paid from a browser redirect alone. Complete Razorpay checkout or refresh status once Razorpay confirms capture.
          </p>
          <div className="thrisus-order-actions">
            <Button
              type="button"
              variant="gold"
              disabled={busy || verifying}
              onClick={handleLaunchOrRetryRazorpay}
              data-testid="order-complete-payment-btn"
            >
              Complete Razorpay Payment
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy || verifying}
              onClick={refreshOrderStatus}
              data-testid="order-refresh-status-btn"
            >
              {busy ? "Checking..." : "Refresh Payment Status"}
            </Button>
          </div>
        </div>
      ) : order.status === "payment_failed" ? (
        <div
          className="auth-alert auth-alert-error"
          role="status"
          aria-live="polite"
          data-testid="order-failed-banner"
        >
          <strong>Payment Failed or Cancelled</strong>
          <p style={{ margin: "0.375rem 0 0.75rem" }}>
            {latestPayment?.safeErrorMessage ??
              "Your Razorpay payment did not complete. No amount was captured; you can safely retry below."}
          </p>
          {order.canRetryPayment ? (
            <Button
              type="button"
              variant="gold"
              disabled={busy || verifying}
              onClick={handleLaunchOrRetryRazorpay}
              data-testid="order-retry-payment-btn"
            >
              {busy ? "Preparing Retry..." : "Retry Payment"}
            </Button>
          ) : null}
        </div>
      ) : null}

      {errorMsg ? (
        <div className="auth-alert auth-alert-error" role="alert" data-testid="order-action-error">
          {errorMsg}
        </div>
      ) : null}

      {previewOrder ? (
        <section
          className="auth-card thrisus-razorpay-sheet"
          aria-labelledby="preview-rzp-title"
          data-testid="razorpay-preview-modal"
        >
          <h2 id="preview-rzp-title">Razorpay Test-Mode Preview Checkout</h2>
          <p className="thrisus-address-card__lines">
            Preview Storefront Mode • Provider Order{" "}
            <code>{previewOrder.razorpayOrderId}</code> • Amount{" "}
            <strong>{formatInrFromPaise(previewOrder.amountPaise)}</strong>
          </p>
          <div className="thrisus-order-actions" style={{ marginTop: "0.75rem" }}>
            <Button
              type="button"
              variant="primary"
              disabled={busy || verifying}
              onClick={handlePreviewSimulateSuccess}
              data-testid="razorpay-preview-success"
            >
              Simulate Test Payment Success
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy || verifying}
              onClick={() =>
                reportFailure({
                  razorpayOrderId: previewOrder.razorpayOrderId,
                  reason: "failed",
                  errorCode: "BAD_REQUEST_ERROR",
                  errorDescription: "Simulated test-mode payment failure.",
                })
              }
              data-testid="razorpay-preview-fail"
            >
              Simulate Failed Payment
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy || verifying}
              onClick={() =>
                reportFailure({
                  razorpayOrderId: previewOrder.razorpayOrderId,
                  reason: "cancelled",
                })
              }
              data-testid="razorpay-preview-cancel"
            >
              Cancel Checkout
            </Button>
          </div>
        </section>
      ) : null}

      <section className="auth-card" aria-labelledby="order-summary-heading">
        <div className="thrisus-account-card__head">
          <h2 id="order-summary-heading">Payment &amp; Totals</h2>
          <span
            className={`thrisus-status-badge thrisus-status-badge--${payMeta.tone}`}
            data-testid="order-payment-badge"
          >
            {payMeta.label}
          </span>
        </div>

        <dl className="thrisus-checkout-lines">
          <div className="thrisus-checkout-line">
            <dt>Payment Method</dt>
            <dd>
              {order.paymentMethod === "cod"
                ? "Cash on Delivery (COD)"
                : "Razorpay Prepaid (Test Mode)"}
            </dd>
          </div>
          {latestPayment?.providerOrderId ? (
            <div className="thrisus-checkout-line">
              <dt>Razorpay Order ID</dt>
              <dd>
                <code className="thrisus-wrap-code">{latestPayment.providerOrderId}</code>
              </dd>
            </div>
          ) : null}
          {latestPayment?.providerPaymentId ? (
            <div className="thrisus-checkout-line">
              <dt>Razorpay Payment ID</dt>
              <dd>
                <code className="thrisus-wrap-code">{latestPayment.providerPaymentId}</code>
              </dd>
            </div>
          ) : null}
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
            <dt>Shipping</dt>
            <dd>
              {order.shippingPaise === 0
                ? "Free"
                : formatInrFromPaise(order.shippingPaise)}
            </dd>
          </div>
          <div className="thrisus-checkout-line">
            <dt>COD Handling Fee</dt>
            <dd>{formatInrFromPaise(order.codFeePaise)}</dd>
          </div>
          <div className="thrisus-checkout-line thrisus-checkout-line--total">
            <dt>Order Total</dt>
            <dd data-testid="order-total">{formatInrFromPaise(order.totalPaise)}</dd>
          </div>
        </dl>
      </section>

      <section className="auth-card" aria-labelledby="order-items-heading">
        <h2 id="order-items-heading">Ordered Pieces ({order.items.length})</h2>
        <ul className="thrisus-cart-list">
          {order.items.map((item) => (
            <li key={item.id} className="thrisus-cart-item" style={{ padding: "0.75rem" }}>
              <div className="thrisus-cart-item__head">
                <div style={{ minWidth: 0 }}>
                  <strong>{item.title}</strong>
                  <p className="thrisus-address-card__lines">
                    <code>{item.sku}</code>
                    {item.sizeLabel ? ` • Size ${item.sizeLabel}` : ""}
                    {item.colorLabel ? ` • ${item.colorLabel}` : ""} • Qty {item.quantity}
                  </p>
                </div>
                <strong className="thrisus-tabular">
                  {formatInrFromPaise(item.lineTotalPaise)}
                </strong>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="auth-card" aria-labelledby="order-address-heading">
        <h2 id="order-address-heading">Delivery Address Snapshot</h2>
        <p className="thrisus-address-card__lines" style={{ margin: 0 }}>
          <strong>{order.address.recipientName}</strong> • {order.address.phone}
          <br />
          {order.address.line1}
          {order.address.line2 ? `, ${order.address.line2}` : ""}
          <br />
          {order.address.city}, {order.address.state} — {order.address.postalCode}
        </p>
      </section>

      <ShipmentTrackingCard
        orderId={order.id}
        orderStatus={order.status}
        isPreviewMode={order.isPreviewMode}
        initialTracking={order.shipment ?? null}
        onTrackingRefreshed={(nextShipment) =>
          setOrder((prev) => ({ ...prev, shipment: nextShipment }))
        }
      />

      <section
        className="auth-card"
        aria-labelledby="order-history-heading"
        data-testid="customer-unified-timeline"
      >
        <h2 id="order-history-heading">Order &amp; Delivery Timeline</h2>
        {(() => {
          const unifiedEntries = buildUnifiedCustomerOrderTimeline(order);
          if (unifiedEntries.length === 0) {
            return (
              <p className="thrisus-address-card__lines">
                No order or courier events recorded yet.
              </p>
            );
          }
          return (
            <ol className="thrisus-order-timeline thrisus-unified-timeline">
              {unifiedEntries.map((entry) => (
                <li key={entry.id} className="thrisus-unified-timeline__item">
                  <div className="thrisus-unified-timeline__head">
                    <span
                      className={`thrisus-status-badge thrisus-status-badge--${entry.statusTone}`}
                    >
                      {entry.stageLabel}
                    </span>
                    <span className="thrisus-address-card__lines">
                      {new Date(entry.timestampIso).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  </div>
                  <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0" }}>
                    {entry.detail}
                    {entry.location ? ` · Location: ${entry.location}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          );
        })()}
      </section>

      <div className="thrisus-order-actions">
        <Button href="/collections" variant="primary">
          Continue Shopping
        </Button>
        {isAuthenticated ? (
          <Button href="/account/orders" variant="secondary">
            View All Orders
          </Button>
        ) : null}
      </div>
    </div>
  );
}
