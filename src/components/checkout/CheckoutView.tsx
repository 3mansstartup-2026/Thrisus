"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import CheckoutLoading from "@/app/checkout/loading";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { useLanguage } from "@/components/layout/LanguageContext";
import { Button } from "@/components/ui/Button";
import { resolveProductFallbackImage } from "@/lib/catalog/fallback-media";
import {
  checkoutAddressSchema,
  COD_HANDLING_FEE_PAISE,
} from "@/lib/checkout/pricing";
import { computeVelvetBoxProgress } from "@/lib/checkout/velvet-box";
import type {
  CartDTO,
  CheckoutQuoteDTO,
  CheckoutReservationDTO,
} from "@/lib/checkout/types";
import type { CustomerAddressDTO } from "@/lib/customer/types";
import type {
  OrderDTO,
  RazorpayClientCheckoutOrderDTO,
} from "@/lib/orders/types";
import { loadRazorpayCheckoutScript } from "@/lib/payments/browser-checkout";

export interface CheckoutViewProps {
  initialCart: CartDTO;
  isAuthenticated: boolean;
  savedAddresses: CustomerAddressDTO[];
}

type CheckoutFieldErrors = Partial<
  Record<
    | "recipientName"
    | "phone"
    | "line1"
    | "line2"
    | "city"
    | "state"
    | "postalCode"
    | "promoCode"
    | "paymentMethod"
    | "address",
    string
  >
>;

function buildCheckoutIdemKey(prefix: string): string {
  return `${prefix}-${globalThis.crypto.randomUUID()}`;
}

const emptySubscribe = () => () => {};

export function CheckoutView({
  initialCart,
  isAuthenticated,
  savedAddresses,
}: CheckoutViewProps) {
  const { t } = useLanguage();
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const router = useRouter();
  const [cart, setCart] = useState<CartDTO>(initialCart);
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    savedAddresses.find((a) => a.isDefault)?.id ?? savedAddresses[0]?.id ?? "new"
  );

  // Autofill-aligned single-column guest / new address form state
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [postalCode, setPostalCode] = useState("");

  const [promoCode, setPromoCode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"prepaid" | "cod">("prepaid");
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);

  const [fieldErrors, setFieldErrors] = useState<CheckoutFieldErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [quote, setQuote] = useState<CheckoutQuoteDTO | null>(null);
  const [reserveIdemKey, setReserveIdemKey] = useState<string | null>(null);
  const [reservation, setReservation] = useState<CheckoutReservationDTO | null>(null);

  const [orderIdemKey, setOrderIdemKey] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<OrderDTO | null>(null);
  const [paymentPhase, setPaymentPhase] = useState<
    "idle" | "creating" | "pending_verification" | "failed"
  >("idle");
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [previewRzpOrder, setPreviewRzpOrder] =
    useState<RazorpayClientCheckoutOrderDTO | null>(null);

  if (!isHydrated) {
    return <CheckoutLoading />;
  }

  const resetQuoteAndOrderState = () => {
    setQuote(null);
    setReservation(null);
    setReserveIdemKey(null);
    setOrderIdemKey(null);
    setCreatedOrder(null);
    setPaymentPhase("idle");
    setPaymentError(null);
    setPreviewRzpOrder(null);
  };

  const handleBagItemQty = async (variantId: string, nextQty: number) => {
    setBusy(true);
    setGeneralError(null);
    resetQuoteAndOrderState();
    try {
      const res = await fetch(`/api/cart/items/${encodeURIComponent(variantId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantity: nextQty,
          idempotencyKey: buildCheckoutIdemKey("chk-qty"),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        cart?: CartDTO;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok || !data.cart) {
        setGeneralError(data.error?.message ?? "Unable to update item quantity.");
        return;
      }
      setCart(data.cart);
      window.dispatchEvent(
        new CustomEvent("thrisus:cart-updated", {
          detail: { totalQuantity: data.cart.totalQuantity },
        })
      );
    } catch {
      setGeneralError("Network error while updating bag summary.");
    } finally {
      setBusy(false);
    }
  };

  const requestQuote = async (options?: {
    method?: "prepaid" | "cod";
    promo?: string;
    advanceToStep3?: boolean;
  }) => {
    const nextMethod = options?.method ?? paymentMethod;
    const nextPromo = options?.promo ?? promoCode;
    const shouldAdvance = options?.advanceToStep3 ?? false;

    setBusy(true);
    setFieldErrors({});
    setGeneralError(null);
    setReservation(null);
    setReserveIdemKey(null);
    setOrderIdemKey(null);
    setCreatedOrder(null);
    setPaymentPhase("idle");
    setPaymentError(null);
    setPreviewRzpOrder(null);

    const usingSavedAddress = isAuthenticated && selectedAddressId !== "new";
    if (!usingSavedAddress) {
      const addressCheck = checkoutAddressSchema.safeParse({
        recipientName,
        phone,
        line1,
        line2: line2 || null,
        city,
        state: stateName,
        postalCode,
      });

      if (!addressCheck.success) {
        const nextErrors: CheckoutFieldErrors = {};
        for (const issue of addressCheck.error.issues) {
          const key = String(issue.path[0] ?? "address") as keyof CheckoutFieldErrors;
          if (!nextErrors[key]) {
            nextErrors[key] = issue.message;
          }
        }
        setFieldErrors(nextErrors);
        setBusy(false);
        return false;
      }
    }

    try {
      const res = await fetch("/api/checkout/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          savedAddressId: usingSavedAddress ? selectedAddressId : null,
          address: usingSavedAddress
            ? null
            : {
                recipientName,
                phone,
                line1,
                line2: line2 || null,
                city,
                state: stateName,
                postalCode,
              },
          promoCode: nextPromo.trim() ? nextPromo.trim().toUpperCase() : null,
          paymentMethod: nextMethod,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        quote?: CheckoutQuoteDTO;
        error?: { code?: string; message?: string; field?: string };
      };
      if (!res.ok || !data.ok || !data.quote) {
        const errField = data.error?.field?.replace(/^address\./, "") as
          | keyof CheckoutFieldErrors
          | undefined;
        if (errField) {
          setFieldErrors({ [errField]: data.error?.message ?? "Invalid value." });
        } else {
          setGeneralError(data.error?.message ?? "Unable to calculate checkout quote.");
        }
        if (errField !== "paymentMethod") {
          setQuote(null);
        }
        return false;
      }

      setQuote(data.quote);
      setReserveIdemKey(buildCheckoutIdemKey("res"));
      setOrderIdemKey(buildCheckoutIdemKey("ord"));
      if (shouldAdvance) {
        setActiveStep(3);
      }
      return true;
    } catch {
      setGeneralError("Network error while calculating verified quote.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleCalculateQuote = async (e: FormEvent) => {
    e.preventDefault();
    await requestQuote({ advanceToStep3: true });
  };

  const handleReserveStock = async () => {
    if (!quote || !reserveIdemKey) return;
    setBusy(true);
    setGeneralError(null);

    try {
      const res = await fetch("/api/checkout/quote/reserve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quoteId: quote.quoteId,
          idempotencyKey: reserveIdemKey,
          ...(quote.quoteToken ? { quoteToken: quote.quoteToken } : {}),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        reservation?: CheckoutReservationDTO;
        error?: { code?: string; message?: string };
      };
      if (!res.ok || !data.ok || !data.reservation) {
        setGeneralError(data.error?.message ?? "Unable to reserve inventory for this quote.");
        if (data.error?.code === "STALE_QUOTE") {
          setQuote(null);
        }
        return;
      }
      setReservation(data.reservation);
    } catch {
      setGeneralError("Network error while locking stock reservation.");
    } finally {
      setBusy(false);
    }
  };

  const ensureOrderCreated = async (): Promise<OrderDTO | null> => {
    if (!quote || !orderIdemKey) return null;
    if (createdOrder && createdOrder.quoteId === quote.quoteId) {
      return createdOrder;
    }

    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        quoteId: quote.quoteId,
        idempotencyKey: orderIdemKey,
        paymentMethod: quote.paymentMethod,
        ...(quote.quoteToken ? { quoteToken: quote.quoteToken } : {}),
      }),
    });

    const data = (await res.json()) as {
      ok?: boolean;
      order?: OrderDTO;
      error?: { code?: string; message?: string };
    };

    if (!res.ok || !data.ok || !data.order) {
      const msg = data.error?.message ?? "Unable to create order.";
      if (
        data.error?.code === "STALE_QUOTE" ||
        data.error?.code === "PRICE_CHANGED"
      ) {
        resetQuoteAndOrderState();
        setGeneralError(msg);
      } else {
        setPaymentError(msg);
        setPaymentPhase("failed");
      }
      return null;
    }

    setCreatedOrder(data.order);
    return data.order;
  };

  const handleConfirmCodOrder = async () => {
    if (!quote || quote.paymentMethod !== "cod") return;
    setBusy(true);
    setGeneralError(null);
    setPaymentError(null);
    setPaymentPhase("creating");

    try {
      const order = await ensureOrderCreated();
      if (!order) return;

      window.dispatchEvent(
        new CustomEvent("thrisus:cart-updated", { detail: { totalQuantity: 0 } })
      );
      router.push(`/orders/${encodeURIComponent(order.id)}`);
    } catch {
      setPaymentError("Network error while confirming Cash on Delivery order.");
      setPaymentPhase("failed");
    } finally {
      setBusy(false);
    }
  };

  const verifyRazorpayPayload = async (
    orderId: string,
    payload: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    }
  ) => {
    setPaymentPhase("pending_verification");
    setPaymentError(null);
    try {
      const res = await fetch("/api/payments/razorpay/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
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
        setPaymentError(
          data.error?.message ?? "Razorpay signature verification failed."
        );
        setPaymentPhase("failed");
        return;
      }

      setCreatedOrder(data.order);
      setPreviewRzpOrder(null);
      window.dispatchEvent(
        new CustomEvent("thrisus:cart-updated", { detail: { totalQuantity: 0 } })
      );
      router.push(`/orders/${encodeURIComponent(data.order.id)}`);
    } catch {
      setPaymentError("Network error while verifying Razorpay payment.");
      setPaymentPhase("failed");
    }
  };

  const handleRazorpayFailureReport = async (
    orderId: string,
    params: {
      razorpayOrderId?: string;
      reason: "cancelled" | "failed" | "timeout";
      errorCode?: string;
      errorDescription?: string;
    }
  ) => {
    setBusy(true);
    try {
      const res = await fetch("/api/payments/razorpay/fail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, ...params }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        order?: OrderDTO;
      };
      if (res.ok && data.ok && data.order) {
        setCreatedOrder(data.order);
        if (data.order.status === "confirmed") {
          router.push(`/orders/${encodeURIComponent(data.order.id)}`);
          return;
        }
      }
    } catch {
      // Keep error state visible even if failure report fails transiently
    } finally {
      setBusy(false);
    }

    setPreviewRzpOrder(null);
    setPaymentPhase("failed");
    setPaymentError(
      params.errorDescription ??
        (params.reason === "cancelled"
          ? "Razorpay checkout was cancelled before payment completed. You can retry safely."
          : "Payment failed; no amount was captured. You can retry safely.")
    );
  };

  const handleLaunchRazorpay = async () => {
    if (!quote || quote.paymentMethod !== "prepaid") return;
    setBusy(true);
    setGeneralError(null);
    setPaymentError(null);
    setPaymentPhase("creating");

    try {
      const order = await ensureOrderCreated();
      if (!order) {
        setBusy(false);
        return;
      }

      const rzpRes = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      });
      const rzpData = (await rzpRes.json()) as {
        ok?: boolean;
        razorpayOrder?: RazorpayClientCheckoutOrderDTO;
        error?: { message?: string };
      };

      if (!rzpRes.ok || !rzpData.ok || !rzpData.razorpayOrder) {
        setPaymentError(
          rzpData.error?.message ?? "Unable to create Razorpay payment order."
        );
        setPaymentPhase("failed");
        setBusy(false);
        return;
      }

      const rzpOrder = rzpData.razorpayOrder;
      if (rzpOrder.isPreviewMode) {
        setPreviewRzpOrder(rzpOrder);
        setPaymentPhase("idle");
        setBusy(false);
        return;
      }

      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        setPaymentError(
          "Unable to load Razorpay Checkout script. Check connectivity or open your order status page to retry."
        );
        setPaymentPhase("failed");
        setBusy(false);
        return;
      }

      const instance = new window.Razorpay({
        key: rzpOrder.keyId,
        amount: rzpOrder.amountPaise,
        currency: rzpOrder.currency,
        name: "THRISHU’S ORNAMENTS",
        description: `Order ${rzpOrder.orderNumber}`,
        order_id: rzpOrder.razorpayOrderId,
        prefill: {
          name: rzpOrder.prefillName,
          contact: rzpOrder.prefillContact,
        },
        theme: { color: "#431866" },
        handler: (response) => {
          void verifyRazorpayPayload(order.id, {
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          });
        },
        modal: {
          ondismiss: () => {
            void handleRazorpayFailureReport(order.id, {
              razorpayOrderId: rzpOrder.razorpayOrderId,
              reason: "cancelled",
            });
          },
        },
      });

      instance.on("payment.failed", (resp) => {
        void handleRazorpayFailureReport(order.id, {
          razorpayOrderId: rzpOrder.razorpayOrderId,
          reason: "failed",
          errorCode: resp.error?.code ?? "payment_failed",
          errorDescription: resp.error?.description,
        });
      });

      setPaymentPhase("idle");
      setBusy(false);
      instance.open();
    } catch {
      setPaymentError("Network error while starting Razorpay checkout.");
      setPaymentPhase("failed");
      setBusy(false);
    }
  };

  const handlePreviewRazorpaySuccess = async () => {
    if (!previewRzpOrder) return;
    setBusy(true);
    setPaymentPhase("pending_verification");
    setPaymentError(null);
    try {
      const paymentId = `pay_preview_${globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`;
      const signRes = await fetch("/api/payments/razorpay/preview-sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: previewRzpOrder.orderId,
          razorpayOrderId: previewRzpOrder.razorpayOrderId,
          razorpayPaymentId: paymentId,
        }),
      });
      const signData = (await signRes.json()) as {
        ok?: boolean;
        razorpaySignature?: string;
        error?: { message?: string };
      };
      if (!signRes.ok || !signData.ok || !signData.razorpaySignature) {
        setPaymentError(
          signData.error?.message ?? "Unable to sign preview test payment."
        );
        setPaymentPhase("failed");
        setBusy(false);
        return;
      }

      await verifyRazorpayPayload(previewRzpOrder.orderId, {
        razorpayOrderId: previewRzpOrder.razorpayOrderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: signData.razorpaySignature,
      });
    } catch {
      setPaymentError("Network error during preview payment verification.");
      setPaymentPhase("failed");
    } finally {
      setBusy(false);
    }
  };

  if (cart.items.length === 0) {
    return (
      <div className="thrisus-checkout-page">
        <div className="thrisus-account-header">
          <div>
            <h1>Checkout</h1>
            <p className="auth-lead">Your shopping bag is currently empty.</p>
          </div>
        </div>
        <section className="auth-card" data-testid="checkout-empty">
          <p className="auth-lead">Add jewelry to your bag before requesting a delivery quote.</p>
          <Button href="/collections" variant="primary">
            Explore Collections
          </Button>
        </section>
      </div>
    );
  }

  const velvetProgress = computeVelvetBoxProgress(cart.subtotalPaise);

  return (
    <div className="thrisus-checkout-page thrisus-checkout-wizard">
      <div className="thrisus-checkout-wizard__header">
        <div>
          <h1>{t.checkout.title}</h1>
          <p className="auth-lead">
            {isAuthenticated
              ? t.checkout.subtitleAuth
              : t.checkout.subtitleGuest}
          </p>
        </div>
        {cart.isPreviewMode ? (
          <span className="smoke-badge">Preview Mode</span>
        ) : null}
      </div>

      <ol
        className="thrisus-checkout-wizard-progress"
        aria-label="Checkout progress"
        data-testid="checkout-progress"
      >
        <li
          className={`thrisus-checkout-wizard-progress__step ${
            activeStep === 1
              ? "thrisus-checkout-wizard-progress__step--active"
              : "thrisus-checkout-wizard-progress__step--done"
          }`}
        >
          <button
            type="button"
            className="thrisus-checkout-wizard-progress__btn"
            aria-current={activeStep === 1 ? "step" : undefined}
            onClick={() => setActiveStep(1)}
            data-testid="checkout-step-tab-1"
          >
            <span className="thrisus-checkout-wizard-progress__num">
              {activeStep > 1 ? "✓" : "1"}
            </span>
            <span>{t.checkout.stepBag} ({cart.totalQuantity})</span>
          </button>
        </li>
        <li
          className={`thrisus-checkout-wizard-progress__step ${
            activeStep === 2
              ? "thrisus-checkout-wizard-progress__step--active"
              : activeStep === 3
              ? "thrisus-checkout-wizard-progress__step--done"
              : ""
          }`}
        >
          <button
            type="button"
            className="thrisus-checkout-wizard-progress__btn"
            aria-current={activeStep === 2 ? "step" : undefined}
            onClick={() => setActiveStep(2)}
            data-testid="checkout-step-tab-2"
          >
            <span className="thrisus-checkout-wizard-progress__num">
              {activeStep > 2 ? "✓" : "2"}
            </span>
            <span>{t.checkout.stepDelivery}</span>
          </button>
        </li>
        <li
          className={`thrisus-checkout-wizard-progress__step ${
            activeStep === 3 ? "thrisus-checkout-wizard-progress__step--active" : ""
          }`}
        >
          <button
            type="button"
            className="thrisus-checkout-wizard-progress__btn"
            aria-current={activeStep === 3 ? "step" : undefined}
            disabled={!quote}
            onClick={() => {
              if (quote) setActiveStep(3);
            }}
            data-testid="checkout-step-tab-3"
          >
            <span className="thrisus-checkout-wizard-progress__num">3</span>
            <span>{t.checkout.stepPayment}</span>
          </button>
        </li>
      </ol>

      {generalError ? (
        <div className="auth-alert auth-alert-error" data-testid="checkout-general-error">
          {generalError}
        </div>
      ) : null}

      {/* STEP 1: Bag & Royal Offers */}
      {activeStep === 1 ? (
        <section className="thrisus-checkout-step-stack" aria-label="Bag and Royal Offers">
          <div
            className="thrisus-checkout-velvet-card"
            data-testid="checkout-velvet-progress"
          >
            <div className="thrisus-checkout-velvet-card__head">
              <strong>
                {velvetProgress.unlocked
                  ? "Complimentary Royal Velvet Jewellery Box unlocked!"
                  : `Add ${formatInrFromPaise(velvetProgress.remainingPaise)} more for a Complimentary Royal Velvet Jewellery Box`}
              </strong>
              <span className="thrisus-tabular">{velvetProgress.percent}%</span>
            </div>
            <div
              className="thrisus-velvet-progress__track"
              role="progressbar"
              aria-valuenow={velvetProgress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="thrisus-velvet-progress__fill"
                style={{ width: `${velvetProgress.percent}%` }}
              />
            </div>
          </div>

          <section className="auth-card" data-testid="checkout-bag-summary">
            <div className="thrisus-account-card__head" style={{ marginBottom: "0.75rem" }}>
              <h2 style={{ margin: 0 }}>Your Royal Bag ({cart.totalQuantity})</h2>
              <Link href="/cart" className="thrisus-checkout-inline-link">
                Open full bag
              </Link>
            </div>
            <ul className="thrisus-cart-list">
              {cart.items.map((item) => {
                const imgUrl = resolveProductFallbackImage({
                  slug: item.productSlug,
                  categorySlug: "",
                  title: item.title,
                }).url;
                return (
                <li key={item.variantId} className="thrisus-cart-item thrisus-checkout-bag-row">
                  <div className="thrisus-checkout-bag-row__media">
                    <Image
                      src={imgUrl}
                      alt={item.title}
                      width={60}
                      height={75}
                      unoptimized={imgUrl.startsWith("/images/thrisus/")}
                      className="thrisus-checkout-bag-row__img"
                    />
                  </div>
                  <div className="thrisus-checkout-bag-row__body">
                    <div className="thrisus-cart-item__head">
                      <div style={{ minWidth: 0 }}>
                        <strong className="thrisus-checkout-bag-row__title">{item.title}</strong>
                        <p className="thrisus-address-card__lines">
                          <code>{item.sku}</code> • {formatInrFromPaise(item.unitPricePaise)} each
                        </p>
                      </div>
                      <strong className="thrisus-tabular">
                        {formatInrFromPaise(item.lineTotalPaise)}
                      </strong>
                    </div>
                    <div className="thrisus-qty-stepper">
                      <button
                        type="button"
                        className="thrisus-qty-stepper__btn"
                        aria-label={`Decrease ${item.title} quantity`}
                        disabled={busy}
                        onClick={() => handleBagItemQty(item.variantId, item.quantity - 1)}
                        data-testid={`checkout-dec-${item.sku}`}
                      >
                        −
                      </button>
                      <span className="thrisus-qty-stepper__val">{item.quantity}</span>
                      <button
                        type="button"
                        className="thrisus-qty-stepper__btn"
                        aria-label={`Increase ${item.title} quantity`}
                        disabled={busy || item.quantity >= item.availableQuantity}
                        onClick={() => handleBagItemQty(item.variantId, item.quantity + 1)}
                        data-testid={`checkout-inc-${item.sku}`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </li>
                );
              })}
            </ul>
          </section>

          <section className="auth-card" aria-label="Apply Coupon or Privilege">
            <h2 style={{ margin: "0 0 0.65rem" }}>{t.checkout.applyCoupon}</h2>
            <div className="auth-field" style={{ marginBottom: 0 }}>
              <label htmlFor="chk-promo">{t.checkout.promoCodeOptional}</label>
              <input
                id="chk-promo"
                name="promoCode"
                type="text"
                value={promoCode}
                onChange={(e) => {
                  setPromoCode(e.target.value.toUpperCase());
                  resetQuoteAndOrderState();
                }}
                aria-invalid={Boolean(fieldErrors.promoCode)}
                aria-describedby={fieldErrors.promoCode ? "checkout-error-promoCode" : undefined}
                placeholder="e.g. UPI5 or ROYAL500"
                data-testid="checkout-promo-input"
              />
              <div className="thrisus-cart-promo__pills" style={{ marginTop: "0.5rem" }}>
                {(["UPI5", "ROYAL500", "FIRST10"] as const).map((code) => {
                  const isApplied = promoCode.trim().toUpperCase() === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      className={`thrisus-cart-promo__pill${
                        isApplied ? " thrisus-cart-promo__pill--active" : ""
                      }`}
                      onClick={() => {
                        setPromoCode(code);
                        if (code === "UPI5") {
                          setPaymentMethod("prepaid");
                        }
                        resetQuoteAndOrderState();
                      }}
                    >
                      {isApplied ? `✓ ${code}` : code}
                    </button>
                  );
                })}
              </div>
              {fieldErrors.promoCode ? (
                <p
                  id="checkout-error-promoCode"
                  className="thrisus-field-error"
                  data-testid="checkout-error-promoCode"
                >
                  {fieldErrors.promoCode}
                </p>
              ) : null}
            </div>
          </section>

          <div className="thrisus-checkout-sticky-bar">
            <div className="thrisus-checkout-sticky-bar__meta">
              <span>{t.checkout.estimatedSubtotal}</span>
              <strong className="thrisus-tabular">
                {formatInrFromPaise(cart.subtotalPaise)}
              </strong>
            </div>
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                setGeneralError(null);
                setActiveStep(2);
              }}
              data-testid="checkout-step1-next"
            >
              {t.checkout.continueToDelivery}
            </Button>
          </div>
        </section>
      ) : null}

      {/* STEP 2: Delivery Address */}
      {activeStep === 2 ? (
        <form
          onSubmit={handleCalculateQuote}
          className="auth-card auth-form thrisus-checkout-step-stack"
          noValidate
          data-testid="checkout-address-form"
        >
          <div className="thrisus-account-card__head">
            <h2 style={{ margin: 0 }}>{t.checkout.deliveryAddress}</h2>
            {!isAuthenticated ? (
              <Link href="/auth/sign-in?next=%2Fcheckout" className="thrisus-checkout-inline-link">
                {t.checkout.signInSaved}
              </Link>
            ) : null}
          </div>

        {isAuthenticated && savedAddresses.length > 0 ? (
          <div className="thrisus-radio-group" role="radiogroup" aria-label="Choose delivery address">
            {savedAddresses.map((addr) => (
              <label key={addr.id} className="thrisus-radio-option">
                <input
                  type="radio"
                  name="savedAddressSelection"
                  checked={selectedAddressId === addr.id}
                  onChange={() => {
                    setSelectedAddressId(addr.id);
                    resetQuoteAndOrderState();
                  }}
                />
                <span>
                  <strong>{addr.recipientName}</strong> ({addr.postalCode})
                  <br />
                  <span className="thrisus-address-card__lines">
                    {addr.line1}, {addr.city}, {addr.state}
                  </span>
                </span>
              </label>
            ))}
            <label className="thrisus-radio-option">
              <input
                type="radio"
                name="savedAddressSelection"
                checked={selectedAddressId === "new"}
                onChange={() => {
                  setSelectedAddressId("new");
                  resetQuoteAndOrderState();
                }}
              />
              <span>
                <strong>{t.checkout.newDeliveryAddress}</strong>
              </span>
            </label>
          </div>
        ) : null}

        {!isAuthenticated || selectedAddressId === "new" ? (
          <>
            <div className="auth-field">
              <label htmlFor="chk-recipient">{t.checkout.recipientName}</label>
              <input
                id="chk-recipient"
                name="recipientName"
                type="text"
                autoComplete="name"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                aria-invalid={Boolean(fieldErrors.recipientName)}
                aria-describedby={fieldErrors.recipientName ? "checkout-error-recipientName" : undefined}
                placeholder="e.g. Ananya Iyer"
                required
              />
              {fieldErrors.recipientName ? (
                <p
                  id="checkout-error-recipientName"
                  className="thrisus-field-error"
                  data-testid="checkout-error-recipientName"
                >
                  {fieldErrors.recipientName}
                </p>
              ) : null}
            </div>

            <div className="auth-field">
              <label htmlFor="chk-phone">{t.checkout.mobileNumber}</label>
              <input
                id="chk-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? "checkout-error-phone" : undefined}
                placeholder="+919876543210"
                required
              />
              {fieldErrors.phone ? (
                <p
                  id="checkout-error-phone"
                  className="thrisus-field-error"
                  data-testid="checkout-error-phone"
                >
                  {fieldErrors.phone}
                </p>
              ) : null}
            </div>

            <div className="auth-field">
              <label htmlFor="chk-line1">{t.checkout.addressLine1}</label>
              <input
                id="chk-line1"
                name="line1"
                type="text"
                autoComplete="address-line1"
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                aria-invalid={Boolean(fieldErrors.line1)}
                aria-describedby={fieldErrors.line1 ? "checkout-error-line1" : undefined}
                placeholder="House no., building, street"
                required
              />
              {fieldErrors.line1 ? (
                <p
                  id="checkout-error-line1"
                  className="thrisus-field-error"
                  data-testid="checkout-error-line1"
                >
                  {fieldErrors.line1}
                </p>
              ) : null}
            </div>

            <div className="auth-field">
              <label htmlFor="chk-line2">{t.checkout.addressLine2}</label>
              <input
                id="chk-line2"
                name="line2"
                type="text"
                autoComplete="address-line2"
                value={line2}
                onChange={(e) => setLine2(e.target.value)}
                placeholder="Near temple or landmark"
              />
            </div>

            <div className="thrisus-checkout-field-row">
              <div className="auth-field">
                <label htmlFor="chk-pin">{t.checkout.pinCode}</label>
                <input
                  id="chk-pin"
                  name="postalCode"
                  type="text"
                  autoComplete="postal-code"
                  inputMode="numeric"
                  maxLength={6}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.postalCode)}
                  aria-describedby={fieldErrors.postalCode ? "checkout-error-postalCode" : undefined}
                  placeholder="600001"
                  required
                  data-testid="checkout-pin-input"
                />
                {fieldErrors.postalCode ? (
                  <p
                    id="checkout-error-postalCode"
                    className="thrisus-field-error"
                    data-testid="checkout-error-postalCode"
                  >
                    {fieldErrors.postalCode}
                  </p>
                ) : null}
              </div>

              <div className="auth-field">
                <label htmlFor="chk-city">{t.checkout.city}</label>
                <input
                  id="chk-city"
                  name="city"
                  type="text"
                  autoComplete="address-level2"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.city)}
                  aria-describedby={fieldErrors.city ? "checkout-error-city" : undefined}
                  placeholder="Chennai"
                  required
                />
                {fieldErrors.city ? (
                  <p
                    id="checkout-error-city"
                    className="thrisus-field-error"
                    data-testid="checkout-error-city"
                  >
                    {fieldErrors.city}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="chk-state">{t.checkout.state}</label>
              <input
                id="chk-state"
                name="state"
                type="text"
                autoComplete="address-level1"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                aria-invalid={Boolean(fieldErrors.state)}
                aria-describedby={fieldErrors.state ? "checkout-error-state" : undefined}
                placeholder="Tamil Nadu"
                required
              />
              {fieldErrors.state ? (
                <p
                  id="checkout-error-state"
                  className="thrisus-field-error"
                  data-testid="checkout-error-state"
                >
                  {fieldErrors.state}
                </p>
              ) : null}
            </div>
          </>
        ) : null}

        <div className="thrisus-checkout-sticky-bar">
          <button
            type="button"
            className="thrisus-checkout-back-btn"
            onClick={() => setActiveStep(1)}
            data-testid="checkout-back-to-bag"
          >
            {t.checkout.editBag}
          </button>
          <Button
            type="submit"
            variant="primary"
            disabled={busy}
            data-testid="checkout-calculate-quote"
          >
            {busy ? t.checkout.verifyingAddress : t.checkout.continueToPayment}
          </Button>
        </div>
      </form>
      ) : null}

      {/* STEP 3: Order Summary, Payment Method & Confirm */}
      {activeStep === 3 && quote ? (
        <section className="thrisus-checkout-step-stack" aria-label="Payment and Confirmation">
          <section
            className="auth-card"
            aria-labelledby="checkout-quote-heading"
            data-testid="checkout-quote-summary"
          >
            <div className="thrisus-account-card__head">
              <h2 id="checkout-quote-heading" style={{ margin: 0 }}>
                {t.checkout.orderSavingsSummary}
              </h2>
              <button
                type="button"
                className="thrisus-checkout-inline-link thrisus-checkout-inline-link--btn"
                onClick={() => setActiveStep(2)}
                data-testid="checkout-edit-address"
              >
                {t.checkout.editAddress}
              </button>
            </div>

            <p className="thrisus-address-card__lines" style={{ margin: "0.4rem 0 0.85rem" }}>
              Delivering to <strong>{quote.address.postalCode}</strong> (
              {quote.pinPolicy.estimatedDaysLabel ?? "Serviceable"}) •{" "}
              <span data-testid="checkout-cod-status">
                {quote.codEligible
                  ? `COD eligible (+${formatInrFromPaise(quote.codFeePreviewPaise)} if COD chosen)`
                  : quote.codIneligibleReason ?? "Prepaid only for this PIN/order"}
              </span>
            </p>

            <dl className="thrisus-checkout-lines" style={{ marginBottom: "1rem" }}>
              <div className="thrisus-checkout-line">
                <dt>{t.checkout.itemSubtotal}</dt>
                <dd data-testid="quote-subtotal">{formatInrFromPaise(quote.subtotalPaise)}</dd>
              </div>
              <div className="thrisus-checkout-line">
                <dt>
                  {t.checkout.discount} {quote.promoCode ? `(${quote.promoCode})` : ""}
                </dt>
                <dd
                  data-testid="quote-discount"
                  className={quote.discountPaise > 0 ? "thrisus-checkout-discount-val" : undefined}
                >
                  {quote.discountPaise > 0 ? `-${formatInrFromPaise(quote.discountPaise)}` : "₹0"}
                </dd>
              </div>
              <div className="thrisus-checkout-line">
                <dt>{t.checkout.shipping}</dt>
                <dd data-testid="quote-shipping">
                  {quote.shippingPaise === 0 ? t.checkout.free : formatInrFromPaise(quote.shippingPaise)}
                </dd>
              </div>
              <div className="thrisus-checkout-line">
                <dt>{t.checkout.codHandlingFee}</dt>
                <dd data-testid="quote-cod-fee">{formatInrFromPaise(quote.codFeePaise)}</dd>
              </div>
              <div className="thrisus-checkout-line">
                <dt>{t.checkout.taxes}</dt>
                <dd>{t.checkout.taxesInclusive}</dd>
              </div>
              <div className="thrisus-checkout-line thrisus-checkout-line--total">
                <dt>{t.checkout.totalPayable}</dt>
                <dd data-testid="quote-total">{formatInrFromPaise(quote.totalPaise)}</dd>
              </div>
            </dl>

            {!reservation ? (
              <Button
                type="button"
                variant="gold"
                fullWidth
                disabled={busy}
                onClick={handleReserveStock}
                data-testid="checkout-reserve-btn"
              >
                {busy ? t.checkout.lockingStock : t.checkout.reserveStock}
              </Button>
            ) : (
              <div className="auth-alert auth-alert-success" data-testid="checkout-reservation-confirmed">
                <strong>
                  Inventory reserved atomically until{" "}
                  {new Date(reservation.reservedExpiresAt).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </strong>
                <p style={{ margin: "0.375rem 0 0" }}>
                  Quote <code>{reservation.quoteId}</code> is locked cleanly with idempotency protection.
                </p>
              </div>
            )}
          </section>

          <section
            className="auth-card thrisus-checkout-payment-panel"
            data-testid="checkout-payment-panel"
          >
            <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
              <legend style={{ fontWeight: 700, marginBottom: "0.65rem", color: "#2D0E45" }}>
                {t.checkout.choosePaymentMethod}
              </legend>
              <div
                className="thrisus-radio-group"
                role="radiogroup"
                aria-label="Choose payment method"
              >
                <label
                  className={`thrisus-radio-option thrisus-checkout-pay-card${
                    paymentMethod === "prepaid" ? " thrisus-checkout-pay-card--selected" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="prepaid"
                    checked={paymentMethod === "prepaid"}
                    disabled={busy}
                    onChange={() => {
                      setPaymentMethod("prepaid");
                      void requestQuote({ method: "prepaid", advanceToStep3: false });
                    }}
                    data-testid="checkout-method-prepaid"
                  />
                  <span>
                    <strong>{t.checkout.prepaidOnline}</strong>
                    <br />
                    <span className="thrisus-address-card__lines">
                      Eligible across all serviceable PINs • ₹0 COD handling fee
                    </span>
                    <button
                      type="button"
                      className="thrisus-checkout-upi-nudge"
                      disabled={busy}
                      onClick={(e) => {
                        e.preventDefault();
                        setPaymentMethod("prepaid");
                        setPromoCode("UPI5");
                        void requestQuote({
                          method: "prepaid",
                          promo: "UPI5",
                          advanceToStep3: false,
                        });
                      }}
                      data-testid="checkout-upi-nudge"
                    >
                      Save extra 5% on Prepaid UPI with code UPI5 — instant confirmation
                    </button>
                  </span>
                </label>

                <label
                  className={`thrisus-radio-option thrisus-checkout-pay-card${
                    paymentMethod === "cod" ? " thrisus-checkout-pay-card--selected" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    checked={paymentMethod === "cod"}
                    disabled={busy}
                    onChange={() => {
                      setPaymentMethod("cod");
                      void requestQuote({ method: "cod", advanceToStep3: false });
                    }}
                    data-testid="checkout-method-cod"
                  />
                  <span>
                    <strong>
                      {t.checkout.cashOnDelivery} (+{formatInrFromPaise(COD_HANDLING_FEE_PAISE)})
                    </strong>
                    <br />
                    <span className="thrisus-address-card__lines">
                      Available on ₹499–₹10,000 orders excluding remote/island &amp; restricted PINs
                    </span>
                  </span>
                </label>
              </div>
              {fieldErrors.paymentMethod ? (
                <p className="thrisus-field-error" data-testid="checkout-error-paymentMethod">
                  {fieldErrors.paymentMethod}
                </p>
              ) : null}
            </fieldset>

            {paymentPhase === "pending_verification" ? (
              <div
                className="auth-card thrisus-status-panel thrisus-status-panel--pending"
                role="status"
                aria-live="polite"
                data-testid="checkout-payment-pending"
              >
                <strong>Verifying payment with server...</strong>
                <p style={{ margin: "0.25rem 0 0" }}>
                  Do not close this screen. Order status updates only after server-side Razorpay signature verification completes.
                </p>
              </div>
            ) : null}

            {paymentError ? (
              <div
                className="auth-alert auth-alert-error"
                role="alert"
                data-testid="checkout-payment-failed"
              >
                <p style={{ margin: 0 }}>{paymentError}</p>
                {createdOrder ? (
                  <p style={{ margin: "0.5rem 0 0" }}>
                    Order reference: <strong>{createdOrder.orderNumber}</strong> •{" "}
                    <Link href={`/orders/${encodeURIComponent(createdOrder.id)}`}>
                      View order &amp; status timeline
                    </Link>
                  </p>
                ) : null}
              </div>
            ) : null}

            {previewRzpOrder ? (
              <div
                className="auth-card thrisus-razorpay-sheet"
                data-testid="razorpay-preview-modal"
              >
                <strong>Razorpay Test-Mode Preview Checkout</strong>
                <p className="thrisus-address-card__lines" style={{ margin: "0.25rem 0 0.75rem" }}>
                  Order <code>{previewRzpOrder.orderNumber}</code> •{" "}
                  {formatInrFromPaise(previewRzpOrder.amountPaise)}
                </p>
                <div className="thrisus-order-actions">
                  <Button
                    type="button"
                    variant="primary"
                    disabled={busy}
                    onClick={handlePreviewRazorpaySuccess}
                    data-testid="razorpay-preview-success"
                  >
                    Simulate Test Payment Success
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      handleRazorpayFailureReport(previewRzpOrder.orderId, {
                        razorpayOrderId: previewRzpOrder.razorpayOrderId,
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
                    disabled={busy}
                    onClick={() =>
                      handleRazorpayFailureReport(previewRzpOrder.orderId, {
                        razorpayOrderId: previewRzpOrder.razorpayOrderId,
                        reason: "cancelled",
                      })
                    }
                    data-testid="razorpay-preview-cancel"
                  >
                    Cancel Checkout
                  </Button>
                </div>
              </div>
            ) : null}
          </section>

          {!previewRzpOrder ? (
            <div className="thrisus-checkout-sticky-bar">
              <div className="thrisus-checkout-sticky-bar__meta">
                <span>{t.checkout.totalPayable}</span>
                <strong className="thrisus-tabular">
                  {formatInrFromPaise(quote.totalPaise)}
                </strong>
              </div>
              {quote.paymentMethod === "cod" ? (
                <Button
                  type="button"
                  variant="primary"
                  disabled={busy || paymentPhase === "creating" || Boolean(fieldErrors.paymentMethod)}
                  onClick={handleConfirmCodOrder}
                  data-testid="checkout-confirm-cod-btn"
                >
                  {busy
                    ? t.checkout.confirmingCod
                    : `${t.checkout.placeCodOrder} • ${formatInrFromPaise(quote.totalPaise)} →`}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  disabled={busy || paymentPhase === "pending_verification"}
                  onClick={handleLaunchRazorpay}
                  data-testid={
                    paymentPhase === "failed"
                      ? "checkout-retry-payment-btn"
                      : "checkout-pay-razorpay-btn"
                  }
                >
                  {busy
                    ? t.checkout.preparingPayment
                    : paymentPhase === "failed"
                    ? `${t.checkout.retryPayment} • ${formatInrFromPaise(quote.totalPaise)} →`
                    : `${t.checkout.paySecurely} • ${formatInrFromPaise(quote.totalPaise)} →`}
                </Button>
              )}
            </div>
          ) : null}
        </section>
      ) : null}

      <ul
        className="thrisus-checkout-trust-strip"
        aria-label="Checkout security and guarantees"
        data-testid="checkout-trust-strip"
      >
        <li>{t.checkout.trustSsl}</li>
        <li>{t.checkout.trustPlating}</li>
        <li>{t.checkout.trustExchange}</li>
      </ul>
    </div>
  );
}
