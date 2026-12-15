"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { BagIcon, CloseIcon } from "@/components/ui/icons";
import { resolveProductFallbackImage } from "@/lib/catalog/fallback-media";
import type { CartDTO } from "@/lib/checkout/types";
import { computeVelvetBoxProgress } from "@/lib/checkout/velvet-box";

export interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onBagCountChange?: (totalQuantity: number) => void;
}

export function CartDrawer({
  open,
  onClose,
  onBagCountChange,
}: CartDrawerProps) {
  const [cart, setCart] = useState<CartDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState("");
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const [appliedDiscountPaise, setAppliedDiscountPaise] = useState(0);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch("/api/cart", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((raw: unknown) => {
        if (!active || !raw) return;
        const json = raw as { ok?: boolean; cart?: CartDTO };
        if (json.ok && json.cart) {
          setCart(json.cart);
          onBagCountChange?.(json.cart.totalQuantity);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, onBagCountChange]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  async function updateQuantity(variantId: string, nextQty: number) {
    setBusyId(variantId);
    try {
      const res = await fetch(
        `/api/cart/items/${encodeURIComponent(variantId)}`,
        {
          method: nextQty <= 0 ? "DELETE" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantity: Math.max(0, nextQty) }),
        }
      );
      const raw: unknown = await res.json();
      const json = raw as { ok?: boolean; cart?: CartDTO };
      if (res.ok && json.ok && json.cart) {
        setCart(json.cart);
        onBagCountChange?.(json.cart.totalQuantity);
        window.dispatchEvent(
          new CustomEvent("thrisus:cart-updated", {
            detail: { totalQuantity: json.cart.totalQuantity },
          })
        );
      }
    } catch {
      // Ignore network errors
    } finally {
      setBusyId(null);
    }
  }

  async function applyQuickPromo(code: string) {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) return;
    setPromoCode(cleanCode);
    setPromoMsg(null);
    try {
      const res = await fetch("/api/cart/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: cleanCode,
          subtotalPaise: cart?.subtotalPaise ?? 0,
          paymentMethod: cleanCode === "UPI5" ? "prepaid" : "all",
        }),
      });
      const raw: unknown = await res.json();
      const json = raw as {
        ok?: boolean;
        discountPaise?: number;
        error?: { message?: string };
      };
      if (res.ok && json.ok) {
        const discount = json.discountPaise ?? 0;
        setAppliedDiscountPaise(discount);
        setPromoMsg(
          discount > 0
            ? `${cleanCode} applied (−${formatInrFromPaise(discount)})`
            : `${cleanCode} selected for checkout.`
        );
      } else {
        setAppliedDiscountPaise(0);
        setPromoMsg(json.error?.message ?? `${cleanCode} saved for checkout.`);
      }
    } catch {
      setPromoMsg(`${cleanCode} ready for checkout.`);
    }
  }

  if (!open) return null;

  const subtotalPaise = cart?.subtotalPaise ?? 0;
  const velvet = computeVelvetBoxProgress(subtotalPaise);
  const netTotalPaise = Math.max(0, subtotalPaise - appliedDiscountPaise);

  return (
    <div
      className="thrisus-cart-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      data-testid="cart-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="thrisus-cart-drawer">
        <header className="thrisus-cart-drawer__head">
          <div className="thrisus-cart-drawer__title-wrap">
            <BagIcon width={18} height={18} />
            <h2>Shopping Bag ({cart?.totalQuantity ?? 0})</h2>
          </div>
          <button
            type="button"
            className="thrisus-cart-drawer__close"
            onClick={onClose}
            aria-label="Close shopping bag"
            data-testid="cart-drawer-close"
          >
            <CloseIcon width={18} height={18} />
          </button>
        </header>

        {/* Complimentary Royal Velvet Jewellery Box Progress */}
        <section
          className="thrisus-velvet-progress"
          aria-label="Complimentary Royal Velvet Jewellery Box progress"
          data-testid="cart-drawer-velvet-progress"
        >
          <p className="thrisus-velvet-progress__text">
            {velvet.unlocked
              ? "Unlocked: Complimentary Royal Velvet Jewellery Box!"
              : `Add ${formatInrFromPaise(velvet.remainingPaise)} more for a Complimentary Royal Velvet Jewellery Box`}
          </p>
          <div className="thrisus-velvet-progress__track" aria-hidden="true">
            <div
              className="thrisus-velvet-progress__fill"
              style={{ width: `${velvet.percent}%` }}
            />
          </div>
        </section>

        <div className="thrisus-cart-drawer__body">
          {loading && !cart ? (
            <p className="thrisus-cart-drawer__empty">Loading your royal bag...</p>
          ) : !cart || cart.items.length === 0 ? (
            <div className="thrisus-cart-drawer__empty">
              <p>Your royal jewellery bag is currently empty.</p>
              <Link
                href="/collections"
                className="thrisus-cart-drawer__checkout-btn"
                onClick={onClose}
              >
                Explore Collections →
              </Link>
            </div>
          ) : (
            <ul className="thrisus-cart-drawer__list">
              {cart.items.map((item) => {
                const imgUrl = resolveProductFallbackImage({
                  slug: item.productSlug,
                  categorySlug: "",
                  title: item.title,
                }).url;
                return (
                  <li key={item.variantId} className="thrisus-cart-drawer__item">
                    <div className="thrisus-cart-drawer__thumb">
                      <Image
                        src={imgUrl}
                        alt={item.title}
                        width={64}
                        height={80}
                        unoptimized={imgUrl.startsWith("/images/thrisus/")}
                      />
                    </div>
                    <div className="thrisus-cart-drawer__item-info">
                      <Link
                        href={`/products/${encodeURIComponent(item.productSlug)}`}
                        className="thrisus-cart-drawer__item-title"
                        onClick={onClose}
                      >
                        {item.title}
                      </Link>
                      <p className="thrisus-cart-drawer__item-meta">
                        {[item.colorLabel, item.sizeLabel]
                          .filter(Boolean)
                          .join(" • ") || item.sku}
                      </p>
                      <div className="thrisus-cart-drawer__item-row">
                        <strong className="thrisus-tabular">
                          {formatInrFromPaise(item.lineTotalPaise)}
                        </strong>
                        <div className="thrisus-cart-drawer__qty">
                          <button
                            type="button"
                            disabled={busyId === item.variantId}
                            aria-label={`Decrease quantity of ${item.title}`}
                            onClick={() =>
                              void updateQuantity(item.variantId, item.quantity - 1)
                            }
                          >
                            −
                          </button>
                          <span className="thrisus-tabular">{item.quantity}</span>
                          <button
                            type="button"
                            disabled={busyId === item.variantId}
                            aria-label={`Increase quantity of ${item.title}`}
                            onClick={() =>
                              void updateQuantity(item.variantId, item.quantity + 1)
                            }
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <footer className="thrisus-cart-drawer__footer">
          <div className="thrisus-cart-drawer__promos">
            <span>1-Tap Privilege:</span>
            <button
              type="button"
              className="thrisus-cart-promo__pill"
              onClick={() => void applyQuickPromo("UPI5")}
              data-testid="cart-drawer-apply-upi5"
            >
              UPI5 (5% Prepaid)
            </button>
            <button
              type="button"
              className="thrisus-cart-promo__pill"
              onClick={() => void applyQuickPromo("ROYAL500")}
              data-testid="cart-drawer-apply-royal500"
            >
              ROYAL500 (₹500 Off)
            </button>
          </div>
          {promoMsg ? (
            <p className="thrisus-cart-drawer__promo-msg" role="status">
              {promoMsg} {promoCode ? `(${promoCode})` : ""}
            </p>
          ) : null}

          <div className="thrisus-cart-drawer__subtotal">
            <span>Estimated Subtotal</span>
            <strong className="thrisus-tabular">
              {formatInrFromPaise(netTotalPaise)}
            </strong>
          </div>

          <div className="thrisus-cart-drawer__cta-row">
            <Link
              href="/cart"
              className="thrisus-cart-drawer__bag-link"
              onClick={onClose}
            >
              View Bag
            </Link>
            <Link
              href="/checkout"
              className="thrisus-cart-drawer__checkout-btn"
              onClick={onClose}
              data-testid="cart-drawer-checkout-link"
            >
              Proceed to Checkout →
            </Link>
          </div>
        </footer>
      </aside>
    </div>
  );
}
