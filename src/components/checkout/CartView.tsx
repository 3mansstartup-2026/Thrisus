"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import CartLoading from "@/app/cart/loading";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { Button } from "@/components/ui/Button";
import { FREE_SHIPPING_THRESHOLD_PAISE } from "@/lib/checkout/pricing";
import type { CartDTO } from "@/lib/checkout/types";

export interface CartViewProps {
  initialCart: CartDTO;
}

function broadcastCartCount(totalQuantity: number) {
  window.dispatchEvent(
    new CustomEvent("thrisus:cart-updated", { detail: { totalQuantity } })
  );
}

function buildCartMutationKey(prefix: string): string {
  return `${prefix}-${globalThis.crypto.randomUUID()}`;
}

const emptySubscribe = () => () => {};

export function CartView({ initialCart }: CartViewProps) {
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [cart, setCart] = useState<CartDTO>(initialCart);
  const [busyVariantId, setBusyVariantId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    title: string;
    discountPaise: number;
    paymentScope: "ALL" | "PREPAID_ONLY";
  } | null>(null);

  const applyPromoCode = async (rawCode: string) => {
    const trimmed = rawCode.trim().toUpperCase();
    if (!trimmed) {
      setPromoError("Enter a promo code to apply.");
      return;
    }
    setPromoBusy(true);
    setPromoError(null);
    try {
      const res = await fetch("/api/cart/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        coupon?: {
          code: string;
          title: string;
          discountPaise: number;
          paymentScope: "ALL" | "PREPAID_ONLY";
        };
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.coupon) {
        setAppliedPromo(null);
        setPromoError(json.error?.message ?? "Unable to apply promo code.");
        return;
      }
      setAppliedPromo(json.coupon);
      setPromoInput(json.coupon.code);
      try {
        sessionStorage.setItem("thrisus:cart-promo", json.coupon.code);
      } catch {
        // Ignore storage errors
      }
    } catch {
      setPromoError("Network error while validating promo code.");
    } finally {
      setPromoBusy(false);
    }
  };

  const handleQuantityChange = async (variantId: string, nextQty: number) => {
    setBusyVariantId(variantId);
    setError(null);
    const idempotencyKey = buildCartMutationKey("cart-upd");

    try {
      const res = await fetch(`/api/cart/items/${encodeURIComponent(variantId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: nextQty, idempotencyKey }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        cart?: CartDTO;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok || !data.cart) {
        setError(data.error?.message ?? "Unable to update bag quantity.");
        return;
      }
      setCart(data.cart);
      broadcastCartCount(data.cart.totalQuantity);
    } catch {
      setError("Network error while updating bag.");
    } finally {
      setBusyVariantId(null);
    }
  };

  const handleRemove = async (variantId: string) => {
    setBusyVariantId(variantId);
    setError(null);

    try {
      const res = await fetch(`/api/cart/items/${encodeURIComponent(variantId)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        cart?: CartDTO;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok || !data.cart) {
        setError(data.error?.message ?? "Unable to remove item.");
        return;
      }
      setCart(data.cart);
      broadcastCartCount(data.cart.totalQuantity);
    } catch {
      setError("Network error while removing item.");
    } finally {
      setBusyVariantId(null);
    }
  };

  const remainingForFreeShipping = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD_PAISE - cart.subtotalPaise
  );

  if (!isHydrated) {
    return <CartLoading />;
  }

  return (
    <div className="thrisus-checkout-page">
      <div className="thrisus-account-header">
        <div>
          <h1>Your Shopping Bag</h1>
          <p className="auth-lead">
            Server-verified prices and live availability. No inventory is locked until you confirm a
            checkout quote.
          </p>
        </div>
        <span className="smoke-badge" data-testid="cart-owner-badge">
          {cart.ownerType === "customer"
            ? "Account Bag"
            : cart.ownerType === "preview"
            ? "Preview Bag"
            : "Guest Bag"}
        </span>
      </div>

      <div className="thrisus-cart-gift-ribbon" role="note">
        <span>Complimentary handcrafted royal velvet chest included</span>
      </div>

      <ol className="thrisus-checkout-progress" aria-label="Checkout steps">
        <li
          className="thrisus-checkout-progress__step thrisus-checkout-progress__step--active"
          aria-current="step"
        >
          1. Bag
        </li>
        <li className="thrisus-checkout-progress__step">2. Delivery &amp; Quote</li>
        <li className="thrisus-checkout-progress__step">3. Payment &amp; Order</li>
      </ol>

      {cart.isPreviewMode ? (
        <p className="thrisus-catalog-notice" style={{ margin: 0 }} data-testid="cart-preview-notice">
          Preview Storefront Mode: prices, shipping, and COD rules reflect approved seed fixtures.
        </p>
      ) : null}

      {cart.warnings.length > 0 ? (
        <div className="auth-alert auth-alert-error" data-testid="cart-warnings">
          {cart.warnings.map((w, idx) => (
            <p key={idx} style={{ margin: 0 }}>
              {w}
            </p>
          ))}
        </div>
      ) : null}

      {error ? (
        <div className="auth-alert auth-alert-error" data-testid="cart-error">
          {error}
        </div>
      ) : null}

      {cart.items.length === 0 ? (
        <section className="auth-card" data-testid="cart-empty">
          <h2 style={{ marginTop: 0 }}>Your bag is empty</h2>
          <p className="auth-lead">
            Discover crafted bridal chokers, temple harams, bangles, and festive earrings.
          </p>
          <Button href="/collections" variant="primary" data-testid="cart-explore-link">
            Browse Collections
          </Button>
        </section>
      ) : (
        <>
          <ul className="thrisus-cart-list" data-testid="cart-items-list">
            {cart.items.map((item) => {
              const busy = busyVariantId === item.variantId;
              return (
                <li
                  key={item.variantId}
                  className="thrisus-cart-item"
                  data-testid={`cart-item-${item.sku}`}
                >
                  <div className="thrisus-cart-item__head">
                    <div style={{ minWidth: 0 }}>
                      <h2 className="thrisus-cart-item__title">
                        <Link href={`/products/${encodeURIComponent(item.productSlug)}`}>
                          {item.title}
                        </Link>
                      </h2>
                      <p className="thrisus-address-card__lines">
                        <code>{item.sku}</code>
                        {item.sizeLabel ? ` • Size ${item.sizeLabel}` : ""}
                        {item.colorLabel ? ` • ${item.colorLabel}` : ""}
                      </p>
                    </div>
                    <strong className="thrisus-tabular" data-testid={`cart-line-total-${item.sku}`}>
                      {formatInrFromPaise(item.lineTotalPaise)}
                    </strong>
                  </div>

                  <p className="thrisus-address-card__lines">
                    Unit price: {formatInrFromPaise(item.unitPricePaise)}
                    {item.mrpPaise > item.unitPricePaise
                      ? ` (MRP ${formatInrFromPaise(item.mrpPaise)})`
                      : ""}{" "}
                    •{" "}
                    {!item.inStock
                      ? "Out of stock / insufficient availability"
                      : item.availableQuantity <= 3
                      ? `Only ${item.availableQuantity} left`
                      : "In stock"}
                  </p>

                  <div className="thrisus-cart-item__controls">
                    <div className="thrisus-qty-stepper">
                      <button
                        type="button"
                        className="thrisus-qty-stepper__btn"
                        aria-label={`Decrease quantity of ${item.title}`}
                        disabled={busy}
                        onClick={() => handleQuantityChange(item.variantId, item.quantity - 1)}
                        data-testid={`cart-dec-${item.sku}`}
                      >
                        −
                      </button>
                      <span
                        className="thrisus-qty-stepper__val"
                        data-testid={`cart-qty-${item.sku}`}
                      >
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        className="thrisus-qty-stepper__btn"
                        aria-label={`Increase quantity of ${item.title}`}
                        disabled={busy || item.quantity >= item.availableQuantity}
                        onClick={() => handleQuantityChange(item.variantId, item.quantity + 1)}
                        data-testid={`cart-inc-${item.sku}`}
                      >
                        +
                      </button>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => handleRemove(item.variantId)}
                      data-testid={`cart-remove-${item.sku}`}
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>

          <section className="auth-card" aria-labelledby="cart-summary-heading" data-testid="cart-summary">
            <div className="thrisus-account-card__head">
              <h2 id="cart-summary-heading">Order Estimate</h2>
              <span className="smoke-badge">{cart.totalQuantity} item(s)</span>
            </div>

            <div className="thrisus-cart-promo">
              <label htmlFor="cart-promo-code" className="thrisus-cart-promo__label">
                Royal Privilege / Promo Code
              </label>
              <div className="thrisus-cart-promo__row">
                <input
                  id="cart-promo-code"
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="e.g. FESTIVE10"
                  className="thrisus-cart-promo__input"
                  data-testid="cart-promo-input"
                />
                <button
                  type="button"
                  className="thrisus-cart-promo__btn"
                  disabled={promoBusy}
                  onClick={() => void applyPromoCode(promoInput)}
                  data-testid="cart-promo-apply"
                >
                  {promoBusy ? "Checking..." : "Apply"}
                </button>
              </div>
              <div className="thrisus-cart-promo__pills">
                {(["FESTIVE10", "PREPAID5"] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    className="thrisus-cart-promo__pill"
                    onClick={() => void applyPromoCode(code)}
                  >
                    Use {code}
                  </button>
                ))}
              </div>
              {promoError ? (
                <p className="thrisus-field-error" role="alert">
                  {promoError}
                </p>
              ) : null}
            </div>

            <dl className="thrisus-checkout-lines" style={{ marginBottom: "1rem" }}>
              <div className="thrisus-checkout-line">
                <dt>Item Subtotal</dt>
                <dd data-testid="cart-subtotal">{formatInrFromPaise(cart.subtotalPaise)}</dd>
              </div>
              {appliedPromo ? (
                <div className="thrisus-checkout-line thrisus-checkout-line--discount">
                  <dt>
                    Promo ({appliedPromo.code})
                    {appliedPromo.paymentScope === "PREPAID_ONLY"
                      ? " • Prepaid"
                      : ""}
                  </dt>
                  <dd data-testid="cart-promo-discount">
                    −{formatInrFromPaise(appliedPromo.discountPaise)}
                  </dd>
                </div>
              ) : null}
              <div className="thrisus-checkout-line">
                <dt>Shipping Estimate</dt>
                <dd>
                  {remainingForFreeShipping === 0
                    ? "Free shipping unlocked"
                    : `₹99 below ₹1,499 (add ${formatInrFromPaise(remainingForFreeShipping)} more)`}
                </dd>
              </div>
              <div className="thrisus-checkout-line">
                <dt>Taxes</dt>
                <dd>Inclusive of all taxes</dd>
              </div>
              {appliedPromo ? (
                <div className="thrisus-checkout-line">
                  <dt>
                    <strong>Estimated Payable</strong>
                  </dt>
                  <dd>
                    <strong>
                      {formatInrFromPaise(
                        Math.max(0, cart.subtotalPaise - appliedPromo.discountPaise)
                      )}
                    </strong>
                  </dd>
                </div>
              ) : null}
            </dl>

            <Button
              href="/checkout"
              variant="burnished"
              fullWidth
              data-testid="cart-proceed-checkout"
            >
              Proceed to Checkout
            </Button>
          </section>
        </>
      )}
    </div>
  );
}
