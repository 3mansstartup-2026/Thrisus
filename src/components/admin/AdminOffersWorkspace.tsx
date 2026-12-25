"use client";

import { useState, type FormEvent } from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { CloseIcon } from "@/components/ui/icons";
import {
  COUPON_PRESET_TEMPLATES,
  type AdminCouponDTO,
  type AdminOffersStatsDTO,
  type CouponPresetTemplate,
} from "@/lib/offers/coupon-schemas";

export interface AdminOffersWorkspaceProps {
  initialCoupons: AdminCouponDTO[];
  initialStats: AdminOffersStatsDTO;
  isPreviewMode: boolean;
  canWrite: boolean;
}

export function AdminOffersWorkspace({
  initialCoupons,
  initialStats,
  isPreviewMode,
  canWrite,
}: AdminOffersWorkspaceProps) {
  const [coupons, setCoupons] = useState<AdminCouponDTO[]>(initialCoupons);
  const [stats, setStats] = useState<AdminOffersStatsDTO>(initialStats);
  const [nowMs] = useState<number>(() => Date.now());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<AdminCouponDTO | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "flat_paise">("percent");
  const [discountValue, setDiscountValue] = useState("10");
  const [maxDiscountRupees, setMaxDiscountRupees] = useState("500");
  const [minOrderRupees, setMinOrderRupees] = useState("1000");
  const [paymentScope, setPaymentScope] = useState<"ALL" | "PREPAID_ONLY">("ALL");
  const [firstOrderOnly, setFirstOrderOnly] = useState(false);
  const [usageLimit, setUsageLimit] = useState("500");

  async function refreshOffers() {
    try {
      const res = await fetch("/api/admin/offers", { cache: "no-store" });
      const raw: unknown = await res.json();
      const json = raw as {
        ok?: boolean;
        coupons?: AdminCouponDTO[];
        stats?: AdminOffersStatsDTO;
      };
      if (res.ok && json.ok && json.coupons && json.stats) {
        setCoupons(json.coupons);
        setStats(json.stats);
      }
    } catch {
      // Ignore refresh error
    }
  }

  function openCreateDrawer(preset?: CouponPresetTemplate) {
    setEditingCoupon(null);
    setError(null);
    if (preset) {
      setCode(preset.payload.code);
      setTitle(preset.payload.title);
      setDiscountType(preset.payload.discountType);
      setDiscountValue(
        preset.payload.discountType === "percent"
          ? String(preset.payload.discountValue)
          : String(Math.round(preset.payload.discountValue / 100))
      );
      setMaxDiscountRupees(String(Math.round(preset.payload.maxDiscountPaise / 100)));
      setMinOrderRupees(String(Math.round(preset.payload.minOrderPaise / 100)));
      setPaymentScope(preset.payload.paymentScope);
      setFirstOrderOnly(preset.payload.firstOrderOnly);
      setUsageLimit(String(preset.payload.usageLimit));
    } else {
      setCode("");
      setTitle("");
      setDiscountType("percent");
      setDiscountValue("10");
      setMaxDiscountRupees("500");
      setMinOrderRupees("999");
      setPaymentScope("ALL");
      setFirstOrderOnly(false);
      setUsageLimit("250");
    }
    setDrawerOpen(true);
  }

  function openEditDrawer(c: AdminCouponDTO) {
    setEditingCoupon(c);
    setError(null);
    setCode(c.code);
    setTitle(c.title);
    setDiscountType(c.discountType);
    setDiscountValue(
      c.discountType === "percent"
        ? String(c.discountValue)
        : String(Math.round(c.discountValue / 100))
    );
    setMaxDiscountRupees(String(Math.round(c.maxDiscountPaise / 100)));
    setMinOrderRupees(String(Math.round(c.minOrderPaise / 100)));
    setPaymentScope(c.paymentScope);
    setFirstOrderOnly(c.firstOrderOnly);
    setUsageLimit(String(c.usageLimit));
    setDrawerOpen(true);
  }

  async function handleSaveCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFeedback(null);

    const parsedValue = Number(discountValue);
    const valInt =
      discountType === "percent"
        ? Math.round(parsedValue)
        : Math.round(parsedValue * 100);
    const maxPaise = Math.max(0, Math.round(Number(maxDiscountRupees || 0) * 100));
    const minPaise = Math.max(0, Math.round(Number(minOrderRupees || 0) * 100));
    const cap = Math.max(0, Math.round(Number(usageLimit || 0)));

    try {
      const url = editingCoupon
        ? `/api/admin/offers/${encodeURIComponent(editingCoupon.id)}`
        : "/api/admin/offers";
      const method = editingCoupon ? "PATCH" : "POST";
      const payload = editingCoupon
        ? {
            title: title.trim(),
            discountType,
            discountValue: valInt,
            maxDiscountPaise: maxPaise,
            minOrderPaise: minPaise,
            paymentScope,
            firstOrderOnly,
            usageLimit: cap,
          }
        : {
            code: code.trim().toUpperCase(),
            title: title.trim(),
            discountType,
            discountValue: valInt,
            maxDiscountPaise: maxPaise,
            minOrderPaise: minPaise,
            paymentScope,
            firstOrderOnly,
            usageLimit: cap,
            isActive: true,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const raw: unknown = await res.json();
      const json = raw as { ok?: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to save coupon.");
        return;
      }

      setDrawerOpen(false);
      setFeedback(
        editingCoupon ? `Updated coupon ${editingCoupon.code}.` : `Created coupon ${code.toUpperCase()}.`
      );
      await refreshOffers();
    } catch {
      setError("Network error while saving coupon.");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(c: AdminCouponDTO) {
    if (!canWrite) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/offers/${encodeURIComponent(c.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      const raw: unknown = await res.json();
      const json = raw as { ok?: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to toggle coupon state.");
        return;
      }
      setFeedback(`${c.code} ${!c.isActive ? "activated" : "paused"}.`);
      await refreshOffers();
    } catch {
      setError("Network error while toggling coupon.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="thrisus-offers-workspace" data-testid="admin-offers-workspace">
      <div className="thrisus-offers-head">
        <div>
          <p className="thrisus-offers-eyebrow">THRISHU’S Promotions Engine</p>
          <h1>Coupons &amp; Offers</h1>
          <p className="thrisus-offers-subtitle">
            Server-authoritative integer paise discounts, prepaid boosters, and redemption caps.
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            className="thrisus-offers-primary-btn"
            onClick={() => openCreateDrawer()}
            data-testid="admin-offers-create-btn"
          >
            + Create Coupon
          </button>
        ) : null}
      </div>

      {isPreviewMode ? (
        <p className="auth-alert" role="status">
          Preview Offers Mode: connect staging Supabase credentials to persist live coupon changes.
        </p>
      ) : null}
      {error ? (
        <p className="auth-alert auth-alert-error" role="alert">
          {error}
        </p>
      ) : null}
      {feedback ? (
        <p className="auth-alert auth-alert-success" role="status">
          {feedback}
        </p>
      ) : null}

      {/* KPI Strip */}
      <section className="thrisus-offers-kpi-grid" aria-label="Offers performance">
        <article className="thrisus-offers-kpi-card">
          <span className="thrisus-offers-kpi-label">Active Campaigns</span>
          <strong className="thrisus-tabular">{stats.activeCampaigns}</strong>
        </article>
        <article className="thrisus-offers-kpi-card">
          <span className="thrisus-offers-kpi-label">Total Redemptions</span>
          <strong className="thrisus-tabular">{stats.totalRedemptions}</strong>
        </article>
        <article className="thrisus-offers-kpi-card">
          <span className="thrisus-offers-kpi-label">Discount Given</span>
          <strong className="thrisus-tabular">
            {formatInrFromPaise(stats.totalDiscountGivenPaise)}
          </strong>
        </article>
        <article className="thrisus-offers-kpi-card">
          <span className="thrisus-offers-kpi-label">Prepaid Boosters</span>
          <strong className="thrisus-tabular">{stats.prepaidBoosterCount}</strong>
        </article>
      </section>

      {/* 1-Click Preset Templates */}
      {canWrite ? (
        <section className="thrisus-offers-panel" aria-label="Quick offer templates">
          <h2>1-Click Preset Templates</h2>
          <div className="thrisus-offers-presets">
            {COUPON_PRESET_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className="thrisus-offers-preset-card"
                onClick={() => openCreateDrawer(tpl)}
              >
                <strong>{tpl.label}</strong>
                <span>{tpl.description}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Visual Campaign Cards Mirroring Storefront Showcase */}
      {coupons.length > 0 ? (
        <section className="thrisus-offers-panel" aria-label="Campaign cards">
          <div className="thrisus-cmd-panel__head">
            <h2>Live Storefront Offer Cards ({coupons.length})</h2>
            <span className="thrisus-cmd-cell-sub">
              Active codes appear in Storefront AnnouncementBar &amp; Offers Strip
            </span>
          </div>
          <div className="thrisus-offers-grid">
            {coupons.slice(0, 6).map((c) => (
              <article
                key={c.id}
                className="thrisus-offer-card"
                style={{ opacity: c.isActive ? 1 : 0.72 }}
              >
                <div className="thrisus-offer-card__top">
                  <span className="thrisus-offer-card__badge">
                    {c.discountType === "percent"
                      ? `${c.discountValue}% OFF`
                      : `FLAT ${formatInrFromPaise(c.discountValue)} OFF`}
                  </span>
                  <span className="thrisus-offer-card__scope">
                    {c.isActive ? "Live on Storefront" : "Paused"}
                  </span>
                </div>
                <h3 className="thrisus-offer-card__title">{c.title}</h3>
                <p className="thrisus-offer-card__meta">
                  {c.minOrderPaise > 0
                    ? `Min. order ${formatInrFromPaise(c.minOrderPaise)}`
                    : "No minimum order"}{" "}
                  • {c.usedCount}
                  {c.usageLimit > 0 ? `/${c.usageLimit}` : ""} used
                </p>
                <div className="thrisus-offer-card__footer">
                  <code className="thrisus-offer-card__code">{c.code}</code>
                  {canWrite ? (
                    <button
                      type="button"
                      disabled={busy}
                      className="thrisus-offer-card__copy"
                      onClick={() => void handleToggleActive(c)}
                    >
                      {c.isActive ? "Pause" : "Activate"}
                    </button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {/* Interactive Coupons Table */}
      <section className="thrisus-offers-panel" aria-label="Coupons list">
        <h2>Configured Coupons</h2>
        {coupons.length === 0 ? (
          <p className="thrisus-offers-empty">No coupons configured yet.</p>
        ) : (
          <div className="thrisus-offers-table-wrap">
            <table className="thrisus-offers-table">
              <thead>
                <tr>
                  <th>Code &amp; Title</th>
                  <th>Benefit</th>
                  <th>Scope</th>
                  <th>Redemptions</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((c) => {
                  const pct =
                    c.usageLimit > 0
                      ? Math.min(100, Math.round((c.usedCount / c.usageLimit) * 100))
                      : 0;
                  const isExpired = Boolean(
                    c.endsAt && Number.isFinite(Date.parse(c.endsAt)) && nowMs >= Date.parse(c.endsAt)
                  );
                  const statusLabel = isExpired
                    ? "Expired"
                    : c.isActive
                    ? "Active"
                    : "Paused";
                  return (
                    <tr key={c.id}>
                      <td>
                        <code>{c.code}</code>
                        <div className="thrisus-offers-cell-sub">{c.title}</div>
                      </td>
                      <td className="thrisus-tabular">
                        {c.discountType === "percent"
                          ? `${c.discountValue}% off`
                          : `${formatInrFromPaise(c.discountValue)} flat`}
                        <div className="thrisus-offers-cell-sub">
                          Min {formatInrFromPaise(c.minOrderPaise)}
                        </div>
                      </td>
                      <td>
                        <span className="smoke-badge">
                          {c.paymentScope === "PREPAID_ONLY" ? "Prepaid Only" : "All Methods"}
                        </span>
                        {c.firstOrderOnly ? (
                          <span className="smoke-badge" style={{ marginLeft: "0.25rem" }}>
                            First Order
                          </span>
                        ) : null}
                      </td>
                      <td>
                        <span className="thrisus-tabular">
                          {c.usedCount} / {c.usageLimit > 0 ? c.usageLimit : "∞"}
                        </span>
                        <div className="thrisus-offers-progress">
                          <span style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={c.isActive}
                          disabled={!canWrite || busy}
                          onClick={() => void handleToggleActive(c)}
                          className={`thrisus-offers-toggle${
                            c.isActive && !isExpired ? " thrisus-offers-toggle--on" : ""
                          }`}
                        >
                          {statusLabel}
                        </button>
                      </td>
                      <td>
                        {canWrite ? (
                          <button
                            type="button"
                            className="thrisus-offers-outline-btn"
                            onClick={() => openEditDrawer(c)}
                          >
                            Edit
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Slide-Over Create/Edit Coupon Drawer */}
      {drawerOpen ? (
        <div
          className="thrisus-offers-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Coupon editor"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <aside className="thrisus-offers-drawer">
            <div className="thrisus-offers-drawer__head">
              <h2>{editingCoupon ? `Edit ${editingCoupon.code}` : "Create Coupon"}</h2>
              <button
                type="button"
                className="thrisus-offers-drawer__close"
                aria-label="Close coupon editor"
                onClick={() => setDrawerOpen(false)}
              >
                <CloseIcon width={18} height={18} />
              </button>
            </div>

            <form className="thrisus-offers-drawer__form" onSubmit={handleSaveCoupon}>
              <label className="thrisus-offers-field">
                <span>Promo Code</span>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingCoupon)}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="FESTIVE10"
                />
              </label>

              <label className="thrisus-offers-field">
                <span>Campaign Title</span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Festive Royal Privilege"
                />
              </label>

              <div className="thrisus-offers-form-row">
                <label className="thrisus-offers-field">
                  <span>Discount Type</span>
                  <select
                    value={discountType}
                    onChange={(e) =>
                      setDiscountType(e.target.value as "percent" | "flat_paise")
                    }
                  >
                    <option value="percent">Percentage (%)</option>
                    <option value="flat_paise">Flat Amount (₹)</option>
                  </select>
                </label>

                <label className="thrisus-offers-field">
                  <span>{discountType === "percent" ? "Percent (%)" : "Flat (₹)"}</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                  />
                </label>
              </div>

              <div className="thrisus-offers-form-row">
                <label className="thrisus-offers-field">
                  <span>Max Discount (₹)</span>
                  <input
                    type="number"
                    min={0}
                    value={maxDiscountRupees}
                    onChange={(e) => setMaxDiscountRupees(e.target.value)}
                  />
                </label>

                <label className="thrisus-offers-field">
                  <span>Min Order (₹)</span>
                  <input
                    type="number"
                    min={0}
                    value={minOrderRupees}
                    onChange={(e) => setMinOrderRupees(e.target.value)}
                  />
                </label>
              </div>

              <div className="thrisus-offers-form-row">
                <label className="thrisus-offers-field">
                  <span>Payment Scope</span>
                  <select
                    value={paymentScope}
                    onChange={(e) =>
                      setPaymentScope(e.target.value as "ALL" | "PREPAID_ONLY")
                    }
                  >
                    <option value="ALL">All Methods</option>
                    <option value="PREPAID_ONLY">Prepaid UPI / Card Only</option>
                  </select>
                </label>

                <label className="thrisus-offers-field">
                  <span>Usage Limit (0 = ∞)</span>
                  <input
                    type="number"
                    min={0}
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                  />
                </label>
              </div>

              <label className="thrisus-offers-checkbox">
                <input
                  type="checkbox"
                  checked={firstOrderOnly}
                  onChange={(e) => setFirstOrderOnly(e.target.checked)}
                />
                <span>Restrict to First Order Only</span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="thrisus-offers-primary-btn"
              >
                {busy ? "Saving..." : editingCoupon ? "Save Changes" : "Publish Coupon"}
              </button>
            </form>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
