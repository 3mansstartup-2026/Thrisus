"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import type {
  CustomerShipmentTrackingDTO,
  ShipmentBadgeTone,
} from "@/lib/shipping/types";

export interface ShipmentTrackingCardProps {
  orderId: string;
  orderStatus: string;
  isPreviewMode: boolean;
  initialTracking: CustomerShipmentTrackingDTO | null;
  onTrackingRefreshed?: (tracking: CustomerShipmentTrackingDTO | null) => void;
}

function getSafeTrackingHref(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "Pending";
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  return new Date(parsed).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function badgeClassForTone(tone: ShipmentBadgeTone): string {
  if (tone === "success") return "thrisus-status-badge thrisus-status-badge--success";
  if (tone === "warning") return "thrisus-status-badge thrisus-status-badge--warning";
  if (tone === "danger") return "thrisus-status-badge thrisus-status-badge--danger";
  if (tone === "info") return "thrisus-status-badge thrisus-status-badge--info";
  return "thrisus-status-badge thrisus-status-badge--neutral";
}

export function ShipmentTrackingCard({
  orderId,
  orderStatus,
  isPreviewMode,
  initialTracking,
  onTrackingRefreshed,
}: ShipmentTrackingCardProps) {
  const [refreshedTracking, setRefreshedTracking] = useState<
    CustomerShipmentTrackingDTO | null | undefined
  >(undefined);
  const tracking =
    refreshedTracking !== undefined ? refreshedTracking : initialTracking;
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleRefreshTracking() {
    if (isPreviewMode) return;
    setRefreshing(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/tracking`, {
        method: "GET",
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        tracking?: { shipment: CustomerShipmentTrackingDTO | null };
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.tracking) {
        setErrorMsg(
          json.error?.message ?? "Unable to refresh shipment tracking right now."
        );
        return;
      }
      setRefreshedTracking(json.tracking.shipment);
      onTrackingRefreshed?.(json.tracking.shipment);
    } catch {
      setErrorMsg("Network error while refreshing shipment tracking.");
    } finally {
      setRefreshing(false);
    }
  }

  const safeTrackingHref = getSafeTrackingHref(tracking?.trackingUrl ?? null);
  const isFulfillableStatus =
    orderStatus === "confirmed" ||
    orderStatus === "processing" ||
    orderStatus === "shipped" ||
    orderStatus === "delivered" ||
    orderStatus === "return_requested" ||
    orderStatus === "returned";

  return (
    <section
      className="auth-card thrisus-tracking-card"
      aria-labelledby="shipment-tracking-heading"
      data-testid="shipment-tracking-card"
    >
      <div className="thrisus-account-card__head">
        <div style={{ minWidth: 0 }}>
          <h2 id="shipment-tracking-heading">Shipment &amp; Courier Tracking</h2>
          <p className="thrisus-address-card__lines" style={{ marginTop: "0.25rem" }}>
            {tracking
              ? tracking.statusDescription
              : isFulfillableStatus
                ? "Your order is confirmed and queued for dispatch preparation. Courier AWB and scan updates will appear here once assigned."
                : "Courier allocation begins once payment or Cash on Delivery verification completes."}
          </p>
        </div>
        <span
          className={badgeClassForTone(tracking?.statusTone ?? "neutral")}
          role="status"
          aria-live="polite"
          data-testid="shipment-status-badge"
        >
          {tracking ? `${tracking.statusBadge} · ${tracking.statusLabel}` : "NOT CREATED · Awaiting Dispatch"}
        </span>
      </div>

      {tracking && (tracking.status === "exception" || tracking.status === "rto") ? (
        <div
          className="auth-alert auth-alert-error"
          role="alert"
          data-testid="shipment-exception-alert"
        >
          <strong>
            {tracking.status === "rto"
              ? "Return to Origin (RTO) Initiated"
              : "Courier Delivery Exception"}
          </strong>
          <p style={{ margin: "0.25rem 0 0" }}>
            {tracking.status === "rto"
              ? "The courier could not complete delivery and is returning the parcel to THRISHU’S ORNAMENTS. Support will coordinate next steps."
              : "Delivery encountered a courier hold or delay. Our fulfilment team has been alerted and is reviewing the shipment."}
          </p>
        </div>
      ) : null}

      {tracking?.staleTracking ? (
        <div
          className="auth-alert"
          role="status"
          data-testid="shipment-stale-notice"
          style={{
            border: "1px solid rgba(180, 128, 36, 0.35)",
            background: "rgba(212, 168, 83, 0.12)",
          }}
        >
          <strong>Tracking update delayed</strong>
          <p style={{ margin: "0.25rem 0 0" }}>
            No new courier scan has arrived in over 48 hours. Refresh status below or contact support with your order number if needed.
          </p>
        </div>
      ) : null}

      {tracking ? (
        <>
          <dl className="thrisus-checkout-lines">
            <div className="thrisus-checkout-line">
              <dt>Airway Bill (AWB)</dt>
              <dd data-testid="shipment-awb">
                {tracking.awbNumber ? (
                  <code className="thrisus-wrap-code">{tracking.awbNumber}</code>
                ) : (
                  "Pending AWB assignment"
                )}
              </dd>
            </div>
            <div className="thrisus-checkout-line">
              <dt>Courier Partner</dt>
              <dd data-testid="shipment-courier">
                {tracking.courierName ?? "Allocating courier partner"}
              </dd>
            </div>
            <div className="thrisus-checkout-line">
              <dt>Last Scan / Update</dt>
              <dd data-testid="shipment-latest-update">
                {formatDateTime(tracking.latestEventAt ?? tracking.pickupScheduledAt)}
              </dd>
            </div>
            {tracking.deliveredAt ? (
              <div className="thrisus-checkout-line">
                <dt>Delivered On</dt>
                <dd>{formatDateTime(tracking.deliveredAt)}</dd>
              </div>
            ) : null}
          </dl>

          <div className="thrisus-order-actions" style={{ marginTop: "0.875rem" }}>
            {safeTrackingHref ? (
              <a
                href={safeTrackingHref}
                target="_blank"
                rel="noopener noreferrer"
                className="smoke-action-link"
                data-testid="shipment-external-track-link"
              >
                Track with Courier Partner
              </a>
            ) : null}
            {!isPreviewMode ? (
              <Button
                type="button"
                variant="secondary"
                disabled={refreshing}
                onClick={handleRefreshTracking}
                data-testid="shipment-refresh-btn"
              >
                {refreshing ? "Refreshing..." : "Refresh Tracking Status"}
              </Button>
            ) : null}
          </div>

          <div className="thrisus-tracking-timeline-block">
            <h3 className="thrisus-tracking-subheading">Shipment Timeline</h3>
            {tracking.events.length > 0 ? (
              <ol className="thrisus-order-timeline" data-testid="shipment-timeline-list">
                {tracking.events.map((ev) => (
                  <li key={ev.id}>
                    <strong>{ev.statusLabel}</strong>
                    {ev.activity ? <span> — {ev.activity}</span> : null}
                    {ev.location ? (
                      <span className="thrisus-address-card__lines"> ({ev.location})</span>
                    ) : null}
                    <br />
                    <span className="thrisus-address-card__lines">
                      {formatDateTime(ev.eventTimestamp ?? ev.createdAt)}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="thrisus-address-card__lines" data-testid="shipment-empty-events">
                Tracking scans will populate here once the courier scans your parcel at pickup.
              </p>
            )}
          </div>
        </>
      ) : (
        <div className="thrisus-order-actions" style={{ marginTop: "0.75rem" }}>
          {!isPreviewMode ? (
            <Button
              type="button"
              variant="secondary"
              disabled={refreshing}
              onClick={handleRefreshTracking}
              data-testid="shipment-refresh-btn"
            >
              {refreshing ? "Checking..." : "Check Dispatch Progress"}
            </Button>
          ) : (
            <p className="thrisus-address-card__lines" style={{ margin: 0 }}>
              Preview Storefront Mode — courier booking activates when live Shiprocket staging keys are connected.
            </p>
          )}
        </div>
      )}

      {errorMsg ? (
        <p className="auth-alert auth-alert-error" role="alert" style={{ marginTop: "0.75rem" }}>
          {errorMsg}
        </p>
      ) : null}
    </section>
  );
}
