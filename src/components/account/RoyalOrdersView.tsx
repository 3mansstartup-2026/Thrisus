"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import {
  BagIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CrownCrestIcon,
  ShieldCheckIcon,
  SparkleIcon,
} from "@/components/ui/icons";
import { resolveProductFallbackImage } from "@/lib/catalog/fallback-media";
import type { CustomerOrderSummaryDTO } from "@/lib/customer/types";
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
} from "@/lib/orders/state-machine";
import type { OrderDTO } from "@/lib/orders/types";
import { getShipmentStatusMeta } from "@/lib/shipping/state-machine";

export interface RoyalOrdersViewProps {
  orders: CustomerOrderSummaryDTO[];
  orderDetailsById: Record<string, OrderDTO>;
  roleLabel: string;
  userEmail: string | null;
}

interface TimelineMilestone {
  key: string;
  label: string;
  description: string;
  statusLabel: "Completed" | "In Progress" | "Pending";
  state: "completed" | "active" | "upcoming";
  timestamp: string | null;
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "Pending";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Pending";
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "Awaiting update";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Awaiting update";
  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function computeEstimatedDelivery(
  summary: CustomerOrderSummaryDTO,
  detail: OrderDTO | null
): string {
  if (detail?.shipment?.deliveredAt) {
    return `Delivered ${formatShortDate(detail.shipment.deliveredAt)}`;
  }
  if (summary.status === "cancelled" || summary.status === "refunded") {
    return ORDER_STATUS_META[summary.status].label;
  }
  const base = new Date(summary.createdAt);
  if (Number.isNaN(base.getTime())) return "3–5 business days";
  base.setDate(base.getDate() + 5);
  return formatShortDate(base.toISOString());
}

function resolveProgressStepIndex(
  summary: CustomerOrderSummaryDTO,
  detail: OrderDTO | null
): number {
  const shipStatus = detail?.shipment?.status ?? summary.shipmentStatus;
  if (summary.status === "delivered" || shipStatus === "delivered") return 3;
  if (summary.status === "shipped" || shipStatus === "in_transit") {
    return 2;
  }
  if (
    summary.status === "confirmed" ||
    summary.status === "processing" ||
    summary.paymentStatus === "captured" ||
    shipStatus === "label_created" ||
    shipStatus === "pickup_scheduled"
  ) {
    return 1;
  }
  return 0;
}

function buildOrderMilestones(
  summary: CustomerOrderSummaryDTO,
  detail: OrderDTO | null
): TimelineMilestone[] {
  const stepIndex = resolveProgressStepIndex(summary, detail);
  const ship = detail?.shipment ?? null;
  const isConfirmed = stepIndex >= 1;
  const isProcessed =
    summary.status === "processing" ||
    summary.status === "shipped" ||
    summary.status === "delivered" ||
    Boolean(ship?.awbNumber || ship?.pickupScheduledAt);
  const isShipped = stepIndex >= 2;
  const isDelivered = stepIndex >= 3;

  return [
    {
      key: "placed",
      label: "Order Placed",
      description: "Your royal order was received and logged.",
      statusLabel: "Completed",
      state: "completed",
      timestamp: formatTimestamp(summary.createdAt),
    },
    {
      key: "confirmed",
      label: "Order Confirmed",
      description:
        summary.paymentMethod === "cod"
          ? "Cash on Delivery confirmation completed."
          : "Payment verified and pieces reserved.",
      statusLabel: isConfirmed ? "Completed" : "In Progress",
      state: isConfirmed ? "completed" : "active",
      timestamp: detail?.confirmedAt
        ? formatTimestamp(detail.confirmedAt)
        : isConfirmed
        ? formatTimestamp(summary.createdAt)
        : "Pending verification",
    },
    {
      key: "processed",
      label: "Order Processed",
      description: "Handcrafted inspection & royal velvet keepsake packaging.",
      statusLabel: isProcessed
        ? "Completed"
        : isConfirmed
        ? "In Progress"
        : "Pending",
      state: isProcessed ? "completed" : isConfirmed ? "active" : "upcoming",
      timestamp: ship?.pickupScheduledAt
        ? formatTimestamp(ship.pickupScheduledAt)
        : isProcessed
        ? formatTimestamp(summary.createdAt)
        : "Scheduled",
    },
    {
      key: "shipped",
      label: "Shipped",
      description: ship?.awbNumber
        ? `Dispatched via ${ship.courierName ?? "Courier"} (AWB ${ship.awbNumber}).`
        : "Handed over to insured courier partner.",
      statusLabel: isShipped
        ? "Completed"
        : isProcessed
        ? "In Progress"
        : "Pending",
      state: isShipped ? "completed" : isProcessed ? "active" : "upcoming",
      timestamp: ship?.shippedAt
        ? formatTimestamp(ship.shippedAt)
        : isShipped
        ? formatTimestamp(ship?.latestEventAt)
        : "Awaiting dispatch",
    },
    {
      key: "delivered",
      label: "Delivered",
      description: "Delivered securely to your destination.",
      statusLabel: isDelivered
        ? "Completed"
        : isShipped
        ? "In Progress"
        : "Pending",
      state: isDelivered ? "completed" : isShipped ? "active" : "upcoming",
      timestamp: ship?.deliveredAt
        ? formatTimestamp(ship.deliveredAt)
        : `Est. ${computeEstimatedDelivery(summary, detail)}`,
    },
  ];
}

export function RoyalOrdersView({
  orders,
  orderDetailsById,
  roleLabel,
  userEmail,
}: RoyalOrdersViewProps) {
  const router = useRouter();
  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    orders[0]?.id ?? ""
  );
  const [lookupOrderId, setLookupOrderId] = useState("");
  const [lookupContact, setLookupContact] = useState(userEmail ?? "");
  const [lookupFeedback, setLookupFeedback] = useState<string | null>(null);

  const activeSummary = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? orders[0] ?? null,
    [orders, selectedOrderId]
  );

  const activeDetail = activeSummary
    ? orderDetailsById[activeSummary.id] ?? null
    : null;

  const handleLookupSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = lookupOrderId.trim();
    const contact = lookupContact.trim().toLowerCase();

    if (!query) {
      setLookupFeedback("Enter an Order ID (for example, TH-2026-7890) to track.");
      return;
    }

    const matched = orders.find((order) => {
      const idMatch =
        order.orderNumber.toLowerCase() === query.toLowerCase() ||
        order.id.toLowerCase() === query.toLowerCase();
      if (!idMatch) return false;
      if (!contact) return true;
      const detail = orderDetailsById[order.id];
      const phoneMatch = detail?.address.phone.toLowerCase().includes(contact);
      const emailMatch = userEmail?.toLowerCase() === contact;
      return Boolean(phoneMatch || emailMatch || !detail);
    });

    if (matched) {
      setSelectedOrderId(matched.id);
      setLookupFeedback(`Showing live tracking for Order #${matched.orderNumber}.`);
      return;
    }

    if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(query)) {
      router.push(`/orders/${encodeURIComponent(query)}`);
      return;
    }

    setLookupFeedback(
      `No matching order found for "${query}" in your account history.`
    );
  };

  const stepIndex = activeSummary
    ? resolveProgressStepIndex(activeSummary, activeDetail)
    : 0;
  const milestones = activeSummary
    ? buildOrderMilestones(activeSummary, activeDetail)
    : [];

  const activeOrderMeta = activeSummary
    ? ORDER_STATUS_META[activeSummary.status]
    : null;
  const activePayMeta = activeSummary
    ? PAYMENT_STATUS_META[activeSummary.paymentStatus]
    : null;
  const activeShipStatus =
    activeDetail?.shipment?.status ?? activeSummary?.shipmentStatus ?? null;
  const activeShipMeta = activeShipStatus
    ? getShipmentStatusMeta(activeShipStatus)
    : null;

  const latestShipEvent = activeDetail?.shipment?.events?.[0] ?? null;

  return (
    <div className="thrisus-orders-page">
      <header className="thrisus-orders-topbar">
        <Link
          href="/account"
          className="thrisus-orders-back-btn"
          aria-label="Back to account"
          data-testid="orders-back-button"
        >
          <ChevronLeftIcon width={20} height={20} />
        </Link>
        <div className="thrisus-orders-topbar__titles">
          <h1>Track Your Order</h1>
          <p className="thrisus-orders-topbar__subtitle">
            Enter your order details or track your live royal shipment
          </p>
        </div>
        <span className="smoke-badge" data-testid="account-role-badge">
          {roleLabel}
        </span>
      </header>

      {/* Card 1: Find Your Order Quick Lookup */}
      <section className="thrisus-orders-card" aria-labelledby="find-order-heading">
        <div className="thrisus-orders-card__head">
          <div>
            <p className="thrisus-orders-eyebrow">Quick Shipment Lookup</p>
            <h2 id="find-order-heading" className="thrisus-orders-card__title">
              Find Your Order
            </h2>
          </div>
          <CrownCrestIcon width={22} height={22} aria-hidden="true" />
        </div>

        <form className="thrisus-orders-lookup-form" onSubmit={handleLookupSubmit}>
          <div className="thrisus-orders-lookup-grid">
            <label className="thrisus-orders-field">
              <span>Order ID</span>
              <input
                type="text"
                value={lookupOrderId}
                onChange={(e) => setLookupOrderId(e.target.value)}
                placeholder="e.g. TH-2026-7890"
                className="thrisus-orders-input"
              />
            </label>
            <label className="thrisus-orders-field">
              <span>Email or Phone</span>
              <input
                type="text"
                value={lookupContact}
                onChange={(e) => setLookupContact(e.target.value)}
                placeholder="you@example.com or +91..."
                className="thrisus-orders-input"
              />
            </label>
          </div>
          <button type="submit" className="thrisus-orders-primary-btn">
            Track Order
          </button>
        </form>

        {lookupFeedback ? (
          <p className="thrisus-orders-lookup-feedback" role="status">
            {lookupFeedback}
          </p>
        ) : null}
      </section>

      {orders.length === 0 || !activeSummary ? (
        <section
          className="thrisus-orders-card thrisus-orders-empty"
          aria-labelledby="empty-orders-heading"
        >
          <div className="thrisus-orders-empty__crest" aria-hidden="true">
            <BagIcon width={26} height={26} />
          </div>
          <h2 id="empty-orders-heading">No orders yet</h2>
          <p className="thrisus-orders-muted">
            You have not placed any orders with THRISHU’S ORNAMENTS yet. Explore our
            handcrafted bridal and festive collections to begin.
          </p>
          <Link href="/collections" className="thrisus-orders-primary-btn">
            Browse Collections
          </Link>
        </section>
      ) : (
        <>
          {/* Order Switcher Pills */}
          <ul className="thrisus-orders-switcher" data-testid="account-orders-list">
            {orders.map((order) => {
              const isSelected = order.id === activeSummary.id;
              return (
                <li
                  key={order.id}
                  data-testid={`account-order-${order.orderNumber}`}
                >
                  <button
                    type="button"
                    className={`thrisus-orders-switch-pill${
                      isSelected ? " thrisus-orders-switch-pill--active" : ""
                    }`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedOrderId(order.id)}
                  >
                    <span>#{order.orderNumber}</span>
                    <span className="thrisus-tabular">
                      {formatInrFromPaise(order.totalPaise)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Card 2: Active Order Header Card */}
          <section className="thrisus-orders-card" aria-label="Active order summary">
            <div className="thrisus-orders-active-head">
              <div>
                <div className="thrisus-orders-active-title-row">
                  <h2 className="thrisus-orders-card__title">
                    Order #{activeSummary.orderNumber}
                  </h2>
                  {activeShipMeta ? (
                    <span
                      className={`thrisus-status-badge thrisus-status-badge--${activeShipMeta.tone}`}
                    >
                      {activeShipMeta.label}
                    </span>
                  ) : activeOrderMeta ? (
                    <span
                      className={`thrisus-status-badge thrisus-status-badge--${activeOrderMeta.tone}`}
                    >
                      {activeOrderMeta.label}
                    </span>
                  ) : null}
                </div>
                <p className="thrisus-orders-muted">
                  Placed on {formatShortDate(activeSummary.createdAt)} •{" "}
                  {activeSummary.itemCount} item(s)
                </p>
              </div>

              <div className="thrisus-orders-head-actions">
                <Link
                  href={`/orders/${encodeURIComponent(activeSummary.id)}`}
                  className="thrisus-orders-outline-btn"
                >
                  Invoice
                </Link>
                <Link
                  href={`/orders/${encodeURIComponent(activeSummary.id)}`}
                  className="thrisus-orders-outline-btn"
                >
                  View Details
                  <ChevronRightIcon width={16} height={16} />
                </Link>
              </div>
            </div>
          </section>

          {/* Card 3: Horizontal 4-Step Delivery Progress Stepper */}
          <section
            className="thrisus-orders-card"
            aria-labelledby="delivery-progress-heading"
          >
            <div className="thrisus-orders-progress-head">
              <h2
                id="delivery-progress-heading"
                className="thrisus-orders-card__title"
              >
                Delivery Progress
              </h2>
              <span className="thrisus-orders-est-pill">
                Estimated delivery: {computeEstimatedDelivery(activeSummary, activeDetail)}
              </span>
            </div>

            <ol className="thrisus-orders-stepper">
              {(["Ordered", "Confirmed", "Shipped", "Delivered"] as const).map(
                (label, idx) => {
                  const isDone = idx <= stepIndex;
                  const isCurrent = idx === stepIndex;
                  return (
                    <li
                      key={label}
                      className={`thrisus-orders-stepper__step${
                        isDone ? " thrisus-orders-stepper__step--done" : ""
                      }${
                        isCurrent ? " thrisus-orders-stepper__step--current" : ""
                      }`}
                    >
                      <span className="thrisus-orders-stepper__node" aria-hidden="true">
                        {isDone ? "✓" : idx + 1}
                      </span>
                      <span className="thrisus-orders-stepper__label">{label}</span>
                    </li>
                  );
                }
              )}
            </ol>
          </section>

          {/* Card 4: Vertical Order Timeline */}
          <section
            className="thrisus-orders-card"
            aria-labelledby="order-timeline-heading"
          >
            <h2 id="order-timeline-heading" className="thrisus-orders-card__title">
              Order Timeline
            </h2>
            <ol className="thrisus-orders-timeline">
              {milestones.map((m) => (
                <li
                  key={m.key}
                  className={`thrisus-orders-timeline__item thrisus-orders-timeline__item--${m.state}`}
                >
                  <span className="thrisus-orders-timeline__dot" aria-hidden="true">
                    {m.state === "completed" ? "✓" : m.state === "active" ? "•" : ""}
                  </span>
                  <div className="thrisus-orders-timeline__content">
                    <div className="thrisus-orders-timeline__top">
                      <strong>{m.label}</strong>
                      <span
                        className={`thrisus-orders-pill thrisus-orders-pill--${m.state}`}
                      >
                        {m.statusLabel}
                      </span>
                    </div>
                    <p className="thrisus-orders-muted">{m.description}</p>
                    <span className="thrisus-orders-time">{m.timestamp}</span>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Card 5: Tracking Information */}
          <section
            className="thrisus-orders-card"
            aria-labelledby="tracking-info-heading"
          >
            <div className="thrisus-orders-card__head">
              <h2 id="tracking-info-heading" className="thrisus-orders-card__title">
                Tracking Information
              </h2>
              {activeShipMeta ? (
                <span
                  className={`thrisus-status-badge thrisus-status-badge--${activeShipMeta.tone}`}
                >
                  {activeShipMeta.label}
                </span>
              ) : null}
            </div>

            <dl className="thrisus-orders-meta-grid">
              <div>
                <dt>Courier Partner</dt>
                <dd>
                  {activeDetail?.shipment?.courierName ??
                    activeSummary.courierName ??
                    "Shiprocket Royal Express"}
                </dd>
              </div>
              <div>
                <dt>Tracking / AWB #</dt>
                <dd>
                  <code>
                    {activeDetail?.shipment?.awbNumber ??
                      activeSummary.awbNumber ??
                      "Pending assignment"}
                  </code>
                </dd>
              </div>
              <div>
                <dt>Estimated Delivery</dt>
                <dd>{computeEstimatedDelivery(activeSummary, activeDetail)}</dd>
              </div>
              <div>
                <dt>Last Update</dt>
                <dd>
                  {formatTimestamp(
                    latestShipEvent?.eventTimestamp ??
                      latestShipEvent?.createdAt ??
                      activeDetail?.shipment?.latestEventAt ??
                      activeSummary.createdAt
                  )}
                </dd>
              </div>
              <div>
                <dt>Last Location</dt>
                <dd>
                  {latestShipEvent?.location ??
                    (activeDetail?.address.city
                      ? `${activeDetail.address.city}, ${activeDetail.address.state}`
                      : "Chennai Dispatch Vault")}
                </dd>
              </div>
            </dl>
          </section>

          {/* Card 6: Order Items Summary */}
          <section
            className="thrisus-orders-card"
            aria-labelledby="order-items-heading"
          >
            <div className="thrisus-orders-card__head">
              <h2 id="order-items-heading" className="thrisus-orders-card__title">
                Order Items
              </h2>
              <span className="thrisus-orders-muted">
                {activeSummary.itemCount} item(s)
              </span>
            </div>

            {activeDetail?.items && activeDetail.items.length > 0 ? (
              <ul className="thrisus-orders-items-list">
                {activeDetail.items.map((item) => {
                  const thumb = resolveProductFallbackImage({
                    slug: item.productSlug,
                    categorySlug: "",
                    title: item.title,
                  });
                  return (
                    <li key={item.id} className="thrisus-orders-item-row">
                      <div className="thrisus-orders-item-thumb">
                        <Image
                          src={thumb.url}
                          alt={thumb.altText}
                          width={64}
                          height={80}
                          className="thrisus-orders-item-img"
                        />
                      </div>
                      <div className="thrisus-orders-item-info">
                        <strong>{item.title}</strong>
                        <p className="thrisus-orders-muted">
                          {[item.colorLabel, item.sizeLabel]
                            .filter(Boolean)
                            .join(" • ") || item.sku}{" "}
                          • Qty {item.quantity}
                        </p>
                      </div>
                      <strong className="thrisus-tabular">
                        {formatInrFromPaise(item.lineTotalPaise)}
                      </strong>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="thrisus-orders-muted">
                {activeSummary.itemCount} royal adornment(s) in this order.
              </p>
            )}

            <div className="thrisus-orders-total-footer">
              <span>Order Total</span>
              <strong className="thrisus-tabular">
                {formatInrFromPaise(activeSummary.totalPaise)}
              </strong>
            </div>
          </section>

          {/* Card 7: Shipping Address & Payment Method */}
          <div className="thrisus-orders-two-col">
            <section
              className="thrisus-orders-card"
              aria-labelledby="shipping-address-heading"
            >
              <div className="thrisus-orders-card__head">
                <h2
                  id="shipping-address-heading"
                  className="thrisus-orders-card__title"
                >
                  Shipping Address
                </h2>
                <SparkleIcon width={18} height={18} aria-hidden="true" />
              </div>
              {activeDetail?.address ? (
                <div className="thrisus-orders-address">
                  <strong>{activeDetail.address.recipientName}</strong>
                  <p className="thrisus-orders-muted">
                    {activeDetail.address.line1}
                    {activeDetail.address.line2
                      ? `, ${activeDetail.address.line2}`
                      : ""}
                  </p>
                  <p className="thrisus-orders-muted">
                    {activeDetail.address.city}, {activeDetail.address.state} —{" "}
                    {activeDetail.address.postalCode}
                  </p>
                  <p className="thrisus-orders-muted">
                    {activeDetail.address.phone}
                  </p>
                </div>
              ) : (
                <p className="thrisus-orders-muted">
                  Saved delivery snapshot available in full order details.
                </p>
              )}
            </section>

            <section
              className="thrisus-orders-card"
              aria-labelledby="payment-method-heading"
            >
              <div className="thrisus-orders-card__head">
                <h2
                  id="payment-method-heading"
                  className="thrisus-orders-card__title"
                >
                  Payment Method
                </h2>
                <ShieldCheckIcon width={18} height={18} aria-hidden="true" />
              </div>
              <div className="thrisus-orders-address">
                <strong>
                  {activeSummary.paymentMethod === "cod"
                    ? "Cash on Delivery"
                    : "Razorpay Prepaid (UPI / Card)"}
                </strong>
                {activePayMeta ? (
                  <p className="thrisus-orders-muted">
                    Status: {activePayMeta.label}
                  </p>
                ) : null}
                <p className="thrisus-orders-pay-total thrisus-tabular">
                  {formatInrFromPaise(activeSummary.totalPaise)}
                </p>
              </div>
            </section>
          </div>

          {/* Card 8: Need Help with Your Order? */}
          <section
            className="thrisus-orders-card thrisus-orders-support"
            aria-labelledby="order-support-heading"
          >
            <h2 id="order-support-heading" className="thrisus-orders-card__title">
              Need Help with Your Order?
            </h2>
            <p className="thrisus-orders-muted">
              Our concierge team can assist with shipment updates, sizing, or
              delivery scheduling.
            </p>
            <div className="thrisus-orders-support__actions">
              <Link
                href="/contact?topic=order-support"
                className="thrisus-orders-outline-btn"
              >
                Contact Support
              </Link>
              <Link
                href={`/orders/${encodeURIComponent(activeSummary.id)}`}
                className="thrisus-orders-primary-btn"
              >
                View Order Details
              </Link>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
