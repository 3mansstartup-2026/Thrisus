"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import type { CsvDryRunReport } from "@/lib/admin/csv";
import type { UNRESOLVED_OPERATIONS_BLOCKERS } from "@/lib/admin/operations-rules";
import type {
  AdminInventoryMovementDTO,
  AdminPromotionDTO,
  AdminReviewModerationDTO,
  AdminVariantStockDTO,
} from "@/lib/admin/operations-service";

export interface AdminOperationsWorkspaceProps {
  canAdjustInventory: boolean;
  canManagePromotions: boolean;
  canModerateReviews: boolean;
  canDryRunCsv: boolean;
  initialVariants: AdminVariantStockDTO[];
  initialMovements: AdminInventoryMovementDTO[];
  initialPromotions: AdminPromotionDTO[];
  initialReviews: AdminReviewModerationDTO[];
  blockers: typeof UNRESOLVED_OPERATIONS_BLOCKERS;
}

function makeClientIdempotencyKey() {
  return `ops-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function defaultPromoWindow() {
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const toLocalInput = (d: Date) =>
    new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  return {
    startsAt: toLocalInput(now),
    expiresAt: toLocalInput(nextWeek),
  };
}

export function AdminOperationsWorkspace({
  canAdjustInventory,
  canManagePromotions,
  canModerateReviews,
  canDryRunCsv,
  initialVariants,
  initialMovements,
  initialPromotions,
  initialReviews,
  blockers,
}: AdminOperationsWorkspaceProps) {
  const [variants, setVariants] = useState(initialVariants);
  const [movements, setMovements] = useState(initialMovements);
  const [promotions, setPromotions] = useState(initialPromotions);
  const [reviews, setReviews] = useState(initialReviews);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Stock adjustment state
  const [selectedVariantId, setSelectedVariantId] = useState(
    initialVariants[0]?.variantId ?? ""
  );
  const [deltaQuantity, setDeltaQuantity] = useState("1");
  const [stockReason, setStockReason] = useState("");
  const [orderRef, setOrderRef] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(makeClientIdempotencyKey);

  // Promotion form state
  const promoWindow = defaultPromoWindow();
  const [promoCode, setPromoCode] = useState("");
  const [promoDescription, setPromoDescription] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "fixed_paise">("percent");
  const [discountValue, setDiscountValue] = useState("10");
  const [maxDiscountPaise, setMaxDiscountPaise] = useState("50000");
  const [minOrderPaise, setMinOrderPaise] = useState("99900");
  const [usageLimit, setUsageLimit] = useState("100");
  const [perUserLimit, setPerUserLimit] = useState("1");
  const [startsAtLocal, setStartsAtLocal] = useState(promoWindow.startsAt);
  const [expiresAtLocal, setExpiresAtLocal] = useState(promoWindow.expiresAt);

  // Review moderation filter & notes
  const [reviewFilter, setReviewFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [reviewNotesById, setReviewNotesById] = useState<Record<string, string>>({});

  // CSV dry-run state
  const [csvText, setCsvText] = useState(
    "product_slug,product_sku,title,category_slug,variant_sku,size_label,color_label,mrp_paise,price_paise,stock_quantity,status,material_disclosure,plating_disclosure,care_instructions\n"
  );
  const [csvReport, setCsvReport] = useState<CsvDryRunReport | null>(null);

  const refreshInventory = async () => {
    const res = await fetch("/api/admin/operations/stock", { cache: "no-store" });
    const data = (await res.json()) as {
      ok?: boolean;
      variants?: AdminVariantStockDTO[];
      movements?: AdminInventoryMovementDTO[];
    };
    if (res.ok && data.ok && data.variants && data.movements) {
      setVariants(data.variants);
      setMovements(data.movements);
    }
  };

  const handleStockAdjustment = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/admin/operations/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: selectedVariantId,
          deltaQuantity: Number(deltaQuantity),
          reason: stockReason,
          orderRef: orderRef || null,
          idempotencyKey,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        adjustment?: { duplicate?: boolean; stockQuantity?: number; reservedQuantity?: number };
        error?: { message?: string };
      };
      if (!res.ok || !data.ok) {
        setError(data.error?.message ?? "Unable to apply stock adjustment.");
        return;
      }

      await refreshInventory();
      setStockReason("");
      setOrderRef("");
      setIdempotencyKey(makeClientIdempotencyKey());
      setNotice(
        data.adjustment?.duplicate
          ? "Duplicate idempotency key detected — returned existing ledger entry safely."
          : `Stock updated cleanly to ${data.adjustment?.stockQuantity ?? 0} units.`
      );
    } catch {
      setError("Network error while adjusting stock.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePromo = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const startsIso = new Date(startsAtLocal).toISOString();
      const expiresIso = new Date(expiresAtLocal).toISOString();
      const res = await fetch("/api/admin/operations/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: promoCode,
          description: promoDescription || null,
          discountType,
          discountValue: Number(discountValue),
          maxDiscountPaise: Number(maxDiscountPaise),
          minOrderPaise: Number(minOrderPaise),
          usageLimit: Number(usageLimit),
          perUserLimit: Number(perUserLimit),
          stackable: false,
          startsAt: startsIso,
          expiresAt: expiresIso,
          active: true,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        promotion?: AdminPromotionDTO;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok || !data.promotion) {
        setError(data.error?.message ?? "Unable to create promotion.");
        return;
      }
      setPromotions((prev) => [data.promotion!, ...prev]);
      setPromoCode("");
      setPromoDescription("");
      setNotice(`Promotion "${data.promotion.code}" created (non-stackable, capped).`);
    } catch {
      setError("Network error while creating promotion.");
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePromo = async (promo: AdminPromotionDTO) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/operations/promotions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: promo.id, active: !promo.active }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        promotion?: AdminPromotionDTO;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok || !data.promotion) {
        setError(data.error?.message ?? "Unable to update promotion.");
        return;
      }
      setPromotions((prev) =>
        prev.map((item) => (item.id === promo.id ? data.promotion! : item))
      );
      setNotice(
        `Promotion "${data.promotion.code}" ${data.promotion.active ? "activated" : "deactivated"}.`
      );
    } catch {
      setError("Network error while updating promotion.");
    } finally {
      setBusy(false);
    }
  };

  const handleModerateReview = async (
    reviewId: string,
    moderationState: "approved" | "rejected"
  ) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/operations/reviews/${reviewId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moderationState,
          moderationNotes: reviewNotesById[reviewId] || null,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        review?: AdminReviewModerationDTO;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok || !data.review) {
        setError(data.error?.message ?? "Unable to moderate review.");
        return;
      }
      setReviews((prev) =>
        prev.map((item) => (item.id === reviewId ? data.review! : item))
      );
      setNotice(`Review marked ${moderationState}.`);
    } catch {
      setError("Network error while moderating review.");
    } finally {
      setBusy(false);
    }
  };

  const handleCsvFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 524_288) {
      setError("Selected CSV file exceeds 512 KiB dry-run limit.");
      return;
    }
    const text = await file.text();
    setCsvText(text);
    setCsvReport(null);
  };

  const handleRunCsvDryRun = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/admin/operations/csv-dry-run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        report?: CsvDryRunReport;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok || !data.report) {
        setError(data.error?.message ?? "Unable to validate CSV dry-run.");
        return;
      }
      setCsvReport(data.report);
      setNotice(
        data.report.valid
          ? `Dry-run passed (${data.report.validRows} valid row(s), 0 applied).`
          : `Dry-run found errors in ${data.report.errorRows} row(s). No changes applied.`
      );
    } catch {
      setError("Network error while validating CSV dry-run.");
    } finally {
      setBusy(false);
    }
  };

  const lowOrZeroStockCount = variants.filter(
    (v) => v.stockHealth === "low_stock" || v.stockHealth === "out_of_stock"
  ).length;

  const filteredReviews =
    reviewFilter === "all"
      ? reviews
      : reviews.filter((r) => r.moderationState === reviewFilter);

  return (
    <div className="thrisus-admin-stack">
      {error ? (
        <div className="auth-error" data-testid="ops-error-banner">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="thrisus-account-notice" data-testid="ops-notice-banner">
          {notice}
        </div>
      ) : null}

      {/* Unresolved Client Business Rules / Blockers */}
      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="ops-blockers-heading"
        data-testid="ops-blockers-panel"
      >
        <div className="thrisus-account-card__head">
          <h2 id="ops-blockers-heading">Open Policy Blockers</h2>
          <span className="smoke-badge">Client sign-off required</span>
        </div>
        <p className="auth-lead">
          Guardrails below remain enforced until approved by client product owners.
        </p>
        <ul className="thrisus-admin-audit-list">
          {blockers.map((blocker) => (
            <li key={blocker.id}>
              <strong>{blocker.title}:</strong> {blocker.description}
            </li>
          ))}
        </ul>
      </section>

      {/* Inventory Adjustments & Append-only Ledger */}
      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="ops-inventory-heading"
        data-testid="ops-inventory-section"
      >
        <div className="thrisus-account-card__head">
          <h2 id="ops-inventory-heading">
            Inventory Movements ({variants.length} SKUs)
          </h2>
          <span className="smoke-badge">
            {lowOrZeroStockCount} low / zero stock
          </span>
        </div>

        {canAdjustInventory && variants.length > 0 ? (
          <form onSubmit={handleStockAdjustment} className="auth-grid" style={{ marginBottom: "1rem" }}>
            <div className="auth-field">
              <label htmlFor="ops-stock-variant">Variant SKU</label>
              <select
                id="ops-stock-variant"
                className="thrisus-admin-select"
                value={selectedVariantId}
                onChange={(e) => setSelectedVariantId(e.target.value)}
                required
              >
                {variants.map((variant) => (
                  <option key={variant.variantId} value={variant.variantId}>
                    {variant.variantSku} — {variant.productTitle} (avail {variant.availableQuantity}, res{" "}
                    {variant.reservedQuantity})
                  </option>
                ))}
              </select>
            </div>

            <div className="auth-field">
              <label htmlFor="ops-stock-delta">Delta Quantity (+/- units)</label>
              <input
                id="ops-stock-delta"
                type="number"
                value={deltaQuantity}
                onChange={(e) => setDeltaQuantity(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ops-stock-reason">Reason (required)</label>
              <input
                id="ops-stock-reason"
                type="text"
                value={stockReason}
                onChange={(e) => setStockReason(e.target.value)}
                placeholder="e.g. Cycle count restock (+5 units)"
                minLength={3}
                maxLength={200}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ops-stock-order-ref">Order / Batch Ref (optional)</label>
              <input
                id="ops-stock-order-ref"
                type="text"
                value={orderRef}
                onChange={(e) => setOrderRef(e.target.value)}
                placeholder="e.g. PO-2026-12"
                maxLength={80}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ops-stock-idempotency">Idempotency Key</label>
              <input
                id="ops-stock-idempotency"
                type="text"
                value={idempotencyKey}
                onChange={(e) => setIdempotencyKey(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="thrisus-account-primary-btn auth-submit"
              disabled={busy}
            >
              {busy ? "Recording..." : "Apply Stock Adjustment"}
            </button>
          </form>
        ) : (
          <p className="auth-lead">
            {canAdjustInventory
              ? "No variants exist in the catalog yet."
              : "Read-only stock view: Owner, Catalog Manager, or Fulfillment role required for adjustments."}
          </p>
        )}

        <ul className="thrisus-admin-entity-list">
          {variants.slice(0, 12).map((variant) => (
            <li key={variant.variantId} className="thrisus-admin-entity-row">
              <div className="thrisus-admin-entity-meta">
                <strong>
                  <code>{variant.variantSku}</code> — {variant.productTitle}
                </strong>
                <p className="thrisus-admin-entity-sub">
                  On hand: {variant.stockQuantity} • Reserved: {variant.reservedQuantity} • Available:{" "}
                  {variant.availableQuantity}
                </p>
              </div>
              <span className="smoke-badge">{variant.stockHealth}</span>
            </li>
          ))}
        </ul>

        {movements.length > 0 ? (
          <div style={{ marginTop: "1rem" }}>
            <h3 style={{ fontSize: "0.95rem", marginBottom: "0.5rem" }}>
              Recent Append-Only Stock Ledger
            </h3>
            <ul className="thrisus-admin-audit-list">
              {movements.slice(0, 8).map((entry) => (
                <li key={entry.id}>
                  <code>{entry.variantSku ?? entry.variantId}</code>:{" "}
                  {entry.deltaQuantity > 0 ? `+${entry.deltaQuantity}` : entry.deltaQuantity} → bal{" "}
                  {entry.balanceAfter} ({entry.reason})
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {/* Promotions & Server-Enforced Caps */}
      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="ops-promos-heading"
        data-testid="ops-promotions-section"
      >
        <div className="thrisus-account-card__head">
          <h2 id="ops-promos-heading">Promotions &amp; Limits ({promotions.length})</h2>
          <span className="smoke-badge">Non-stackable • Capped</span>
        </div>

        {canManagePromotions ? (
          <form onSubmit={handleCreatePromo} className="auth-grid" style={{ marginBottom: "1rem" }}>
            <div className="auth-field">
              <label htmlFor="ops-promo-code">Promo Code</label>
              <input
                id="ops-promo-code"
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="e.g. PONGAL15"
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ops-promo-type">Discount Type</label>
              <select
                id="ops-promo-type"
                className="thrisus-admin-select"
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value === "fixed_paise" ? "fixed_paise" : "percent")
                }
              >
                <option value="percent">Percent (max 80%)</option>
                <option value="fixed_paise">Fixed Paise</option>
              </select>
            </div>

            <div className="auth-field">
              <label htmlFor="ops-promo-val">Discount Value</label>
              <input
                id="ops-promo-val"
                type="number"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                min={1}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ops-promo-cap">Max Discount Cap (paise)</label>
              <input
                id="ops-promo-cap"
                type="number"
                value={maxDiscountPaise}
                onChange={(e) => setMaxDiscountPaise(e.target.value)}
                min={1}
                max={500000}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ops-promo-min">Min Order (paise)</label>
              <input
                id="ops-promo-min"
                type="number"
                value={minOrderPaise}
                onChange={(e) => setMinOrderPaise(e.target.value)}
                min={0}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ops-promo-limit">Total Usage Limit</label>
              <input
                id="ops-promo-limit"
                type="number"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                min={1}
                max={100000}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ops-promo-user-limit">Per-User Limit</label>
              <input
                id="ops-promo-user-limit"
                type="number"
                value={perUserLimit}
                onChange={(e) => setPerUserLimit(e.target.value)}
                min={1}
                max={10}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ops-promo-start">Starts At</label>
              <input
                id="ops-promo-start"
                type="datetime-local"
                value={startsAtLocal}
                onChange={(e) => setStartsAtLocal(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ops-promo-end">Expires At</label>
              <input
                id="ops-promo-end"
                type="datetime-local"
                value={expiresAtLocal}
                onChange={(e) => setExpiresAtLocal(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ops-promo-desc">Description (optional)</label>
              <input
                id="ops-promo-desc"
                type="text"
                value={promoDescription}
                onChange={(e) => setPromoDescription(e.target.value)}
                maxLength={240}
              />
            </div>

            <button
              type="submit"
              className="thrisus-account-primary-btn auth-submit"
              disabled={busy}
            >
              {busy ? "Saving..." : "Create Capped Promo"}
            </button>
          </form>
        ) : (
          <p className="auth-lead">
            Read-only promo view: Owner or Catalog Manager role required to create or toggle promotions.
          </p>
        )}

        <ul className="thrisus-admin-entity-list">
          {promotions.map((promo) => (
            <li key={promo.id} className="thrisus-admin-entity-row">
              <div className="thrisus-admin-entity-meta">
                <strong>
                  <code>{promo.code}</code> —{" "}
                  {promo.discountType === "percent"
                    ? `${promo.discountValue}% off`
                    : formatInrFromPaise(promo.discountValue)}
                </strong>
                <p className="thrisus-admin-entity-sub">
                  Cap {formatInrFromPaise(promo.maxDiscountPaise)} • Min order{" "}
                  {formatInrFromPaise(promo.minOrderPaise)} • Uses {promo.usedCount}/{promo.usageLimit} •
                  Non-stackable
                </p>
                <div className="thrisus-admin-pill-list">
                  <span className="smoke-badge">
                    {promo.expired
                      ? "Expired"
                      : promo.capReached
                      ? "Cap reached"
                      : promo.active
                      ? "Active"
                      : "Paused"}
                  </span>
                </div>
              </div>
              {canManagePromotions ? (
                <button
                  type="button"
                  className="thrisus-account-secondary-btn"
                  onClick={() => handleTogglePromo(promo)}
                  disabled={busy}
                >
                  {promo.active ? "Deactivate" : "Activate"}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      {/* Review Moderation */}
      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="ops-reviews-heading"
        data-testid="ops-reviews-section"
      >
        <div className="thrisus-account-card__head">
          <h2 id="ops-reviews-heading">Review Moderation ({reviews.length})</h2>
          <select
            aria-label="Filter reviews by moderation state"
            className="thrisus-admin-select"
            value={reviewFilter}
            onChange={(e) =>
              setReviewFilter(
                e.target.value === "pending" ||
                  e.target.value === "approved" ||
                  e.target.value === "rejected"
                  ? e.target.value
                  : "all"
              )
            }
          >
            <option value="all">All states</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        {filteredReviews.length === 0 ? (
          <p className="auth-lead">No reviews match the selected state.</p>
        ) : (
          <ul className="thrisus-admin-entity-list">
            {filteredReviews.map((review) => (
              <li key={review.id} className="thrisus-admin-entity-row">
                <div className="thrisus-admin-entity-meta">
                  <strong>
                    {review.rating}/5 — {review.title ?? "Customer review"} (
                    {review.productTitle ?? review.productSlug ?? review.productId})
                  </strong>
                  <p className="thrisus-admin-entity-sub">
                    By {review.authorDisplayName} •{" "}
                    {review.verifiedPurchase ? "Verified purchase" : "Unverified"} • State:{" "}
                    <strong>{review.moderationState}</strong>
                  </p>
                  <p style={{ margin: "0.35rem 0", fontSize: "0.9rem" }}>{review.body}</p>
                  {canModerateReviews ? (
                    <input
                      type="text"
                      aria-label={`Moderation note for ${review.id}`}
                      placeholder="Optional internal moderation note"
                      value={reviewNotesById[review.id] ?? review.moderationNotes ?? ""}
                      onChange={(e) =>
                        setReviewNotesById((prev) => ({
                          ...prev,
                          [review.id]: e.target.value,
                        }))
                      }
                      style={{ marginTop: "0.25rem" }}
                    />
                  ) : null}
                </div>

                {canModerateReviews ? (
                  <div className="thrisus-address-card__actions">
                    <button
                      type="button"
                      className="thrisus-account-primary-btn"
                      onClick={() => handleModerateReview(review.id, "approved")}
                      disabled={busy || review.moderationState === "approved"}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="thrisus-account-secondary-btn"
                      onClick={() => handleModerateReview(review.id, "rejected")}
                      disabled={busy || review.moderationState === "rejected"}
                    >
                      Reject
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* CSV Dry-Run Validation & Formula-Safe Export */}
      <section
        className="auth-card thrisus-admin-card"
        aria-labelledby="ops-csv-heading"
        data-testid="ops-csv-section"
      >
        <div className="thrisus-account-card__head">
          <h2 id="ops-csv-heading">Catalog CSV Dry-Run &amp; Export</h2>
          <a
            href="/api/admin/operations/csv-export"
            className="smoke-action-link"
            download="thrisus-catalog-export.csv"
          >
            Export Formula-Safe CSV
          </a>
        </div>
        <p className="auth-lead">
          Validate CSV rows against paise pricing, SKU/slug formats, approved claims, and
          spreadsheet formula safety. Dry-run only — zero database rows are mutated.
        </p>

        {canDryRunCsv ? (
          <form onSubmit={handleRunCsvDryRun} className="auth-grid">
            <div className="auth-field">
              <label htmlFor="ops-csv-file">Upload CSV File (optional, max 512 KiB)</label>
              <input
                id="ops-csv-file"
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileSelect}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="ops-csv-text">CSV Content (Dry-Run Validation)</label>
              <textarea
                id="ops-csv-text"
                rows={5}
                className="thrisus-admin-textarea"
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="thrisus-account-primary-btn auth-submit"
              disabled={busy}
            >
              {busy ? "Validating..." : "Run CSV Dry-Run Check"}
            </button>
          </form>
        ) : (
          <p className="auth-lead">
            CSV dry-run requires Owner or Catalog Manager permission. Formula-safe CSV export
            remains available above.
          </p>
        )}

        {csvReport ? (
          <div className="thrisus-admin-preview-box" style={{ marginTop: "1rem" }}>
            <p style={{ margin: "0 0 0.5rem", fontWeight: 600 }}>
              Dry-Run Summary: {csvReport.valid ? "VALID" : "ERRORS FOUND"} • Total rows:{" "}
              {csvReport.totalRows} • Valid: {csvReport.validRows} • Error rows:{" "}
              {csvReport.errorRows} • Applied: {csvReport.applied ? "yes" : "no (dry-run)"}
            </p>
            {csvReport.fatalError ? (
              <p className="auth-error" style={{ margin: 0 }}>
                {csvReport.fatalError}
              </p>
            ) : null}
            {csvReport.issues.length > 0 ? (
              <ul className="thrisus-admin-audit-list">
                {csvReport.issues.map((issue, idx) => (
                  <li key={`${issue.rowNumber}-${issue.field}-${idx}`}>
                    Row {issue.rowNumber} ({issue.field}) [{issue.code}]: {issue.message}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}
