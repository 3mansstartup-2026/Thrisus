"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import CheckoutLoading from "@/app/checkout/loading";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { Button } from "@/components/ui/Button";
import {
  checkoutAddressSchema,
  COD_HANDLING_FEE_PAISE,
  UNRESOLVED_CHECKOUT_BLOCKERS,
} from "@/lib/checkout/pricing";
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

  const handleCalculateQuote = async (e: FormEvent) => {
    e.preventDefault();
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
        return;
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
          promoCode: promoCode.trim() ? promoCode.trim().toUpperCase() : null,
          paymentMethod,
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
        setQuote(null);
        return;
      }

      setQuote(data.quote);
      setReserveIdemKey(buildCheckoutIdemKey("res"));
      setOrderIdemKey(buildCheckoutIdemKey("ord"));
    } catch {
      setGeneralError("Network error while calculating verified quote.");
    } finally {
      setBusy(false);
    }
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
        name: "THRISUS Royal Adornments",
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

  return (
    <div className="thrisus-checkout-page">
      <div className="thrisus-account-header">
        <div>
          <h1>Express Checkout</h1>
          <p className="auth-lead">
            {isAuthenticated
              ? "Select a saved address or enter delivery details for a server-verified quote."
              : "Checking out as guest — totals, promos, shipping, and COD rules are verified server-side."}
          </p>
        </div>
      </div>

      <ol className="thrisus-checkout-progress" aria-label="Checkout progress" data-testid="checkout-progress">
        <li className="thrisus-checkout-progress__step thrisus-checkout-progress__step--done">
          <Link href="/cart">1. Bag ({cart.totalQuantity})</Link>
        </li>
        <li
          className={`thrisus-checkout-progress__step ${
            quote ? "thrisus-checkout-progress__step--done" : "thrisus-checkout-progress__step--active"
          }`}
          aria-current={quote ? undefined : "step"}
        >
          2. Delivery &amp; Quote
        </li>
        <li
          className={`thrisus-checkout-progress__step ${
            quote ? "thrisus-checkout-progress__step--active" : ""
          }`}
          aria-current={quote ? "step" : undefined}
        >
          3. Payment &amp; Order
        </li>
      </ol>

      {cart.isPreviewMode ? (
        <p className="thrisus-catalog-notice" style={{ margin: 0 }}>
          Preview Checkout Mode: seed catalog pricing &amp; promo (`FESTIVE10`) are verified on
          the server without calling live payment gateways.
        </p>
      ) : null}

      {/* Editable Summary Accordion */}
      <details className="auth-card" open data-testid="checkout-bag-summary">
        <summary style={{ cursor: "pointer", fontWeight: 700, color: "var(--thrisus-brand-plum)" }}>
          Editable Bag Summary — {cart.totalQuantity} item(s) •{" "}
          {formatInrFromPaise(cart.subtotalPaise)}
        </summary>
        <ul className="thrisus-cart-list" style={{ marginTop: "0.75rem" }}>
          {cart.items.map((item) => (
            <li key={item.variantId} className="thrisus-cart-item" style={{ padding: "0.75rem" }}>
              <div className="thrisus-cart-item__head">
                <div style={{ minWidth: 0 }}>
                  <strong>{item.title}</strong>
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
            </li>
          ))}
        </ul>
      </details>

      {generalError ? (
        <div className="auth-alert auth-alert-error" data-testid="checkout-general-error">
          {generalError}
        </div>
      ) : null}

      {/* Delivery Address, Promo, Payment Preference Form */}
      <form
        onSubmit={handleCalculateQuote}
        className="auth-card auth-form"
        noValidate
        data-testid="checkout-address-form"
      >
        <div className="thrisus-account-card__head">
          <h2 style={{ margin: 0 }}>Delivery &amp; Payment</h2>
          {!isAuthenticated ? (
            <Link href="/auth/sign-in?next=%2Fcheckout" style={{ fontSize: "0.875rem" }}>
              Sign in for saved addresses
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
                <strong>Enter a new delivery address</strong>
              </span>
            </label>
          </div>
        ) : null}

        {!isAuthenticated || selectedAddressId === "new" ? (
          <>
            <div className="auth-field">
              <label htmlFor="chk-recipient">Recipient full name</label>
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
              <label htmlFor="chk-phone">Mobile number</label>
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
              <label htmlFor="chk-line1">House / Flat / Street address</label>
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
              <label htmlFor="chk-line2">Apartment / Landmark (optional)</label>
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

            <div className="auth-field">
              <label htmlFor="chk-city">City / Town</label>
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

            <div className="auth-field">
              <label htmlFor="chk-state">State / Union Territory</label>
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

            <div className="auth-field">
              <label htmlFor="chk-pin">6-digit Indian PIN code</label>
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
          </>
        ) : null}

        <div className="auth-field">
          <label htmlFor="chk-promo">Promo code (optional)</label>
          <input
            id="chk-promo"
            name="promoCode"
            type="text"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            aria-invalid={Boolean(fieldErrors.promoCode)}
            aria-describedby={fieldErrors.promoCode ? "checkout-error-promoCode" : undefined}
            placeholder="e.g. FESTIVE10"
            data-testid="checkout-promo-input"
          />
          <div className="thrisus-cart-promo__pills" style={{ marginTop: "0.4rem" }}>
            {(["UPI5", "ROYAL500", "FIRST10"] as const).map((code) => (
              <button
                key={code}
                type="button"
                className="thrisus-cart-promo__pill"
                onClick={() => setPromoCode(code)}
              >
                {code}
              </button>
            ))}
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

        <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
          <legend style={{ fontWeight: 700, marginBottom: "0.5rem" }}>Payment Method</legend>
          <div
            className="thrisus-radio-group"
            role="radiogroup"
            aria-label="Choose payment method"
          >
            <label className="thrisus-radio-option">
              <input
                type="radio"
                name="paymentMethod"
                value="prepaid"
                checked={paymentMethod === "prepaid"}
                onChange={() => {
                  setPaymentMethod("prepaid");
                  resetQuoteAndOrderState();
                }}
                data-testid="checkout-method-prepaid"
              />
              <span>
                <strong>Prepaid Online (UPI / Card / NetBanking)</strong>
                <br />
                <span className="thrisus-address-card__lines">
                  Eligible across all serviceable PIN codes • ₹0 COD handling fee
                </span>
                <button
                  type="button"
                  className="thrisus-checkout-upi-nudge"
                  onClick={(e) => {
                    e.preventDefault();
                    setPaymentMethod("prepaid");
                    setPromoCode("UPI5");
                    resetQuoteAndOrderState();
                  }}
                  data-testid="checkout-upi-nudge"
                >
                  Save extra 5% on Prepaid UPI with code UPI5 — instant confirmation
                </button>
              </span>
            </label>

            <label className="thrisus-radio-option">
              <input
                type="radio"
                name="paymentMethod"
                value="cod"
                checked={paymentMethod === "cod"}
                onChange={() => {
                  setPaymentMethod("cod");
                  resetQuoteAndOrderState();
                }}
                data-testid="checkout-method-cod"
              />
              <span>
                <strong>
                  Cash on Delivery (+{formatInrFromPaise(COD_HANDLING_FEE_PAISE)} COD handling fee)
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

        <Button
          type="submit"
          variant="primary"
          fullWidth
          disabled={busy}
          data-testid="checkout-calculate-quote"
        >
          {busy ? "Verifying Quote..." : "Verify Delivery & Calculate Quote"}
        </Button>
      </form>

      {/* Server-Computed Quote Breakdown & Atomic Hold */}
      {quote ? (
        <section
          className="auth-card"
          aria-labelledby="checkout-quote-heading"
          data-testid="checkout-quote-summary"
        >
          <div className="thrisus-account-card__head">
            <h2 id="checkout-quote-heading">Verified Checkout Quote</h2>
            <span className="smoke-badge">
              Valid until {new Date(quote.expiresAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>

          <p className="thrisus-address-card__lines" style={{ marginBottom: "0.75rem" }}>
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
              <dt>Item Subtotal</dt>
              <dd data-testid="quote-subtotal">{formatInrFromPaise(quote.subtotalPaise)}</dd>
            </div>
            <div className="thrisus-checkout-line">
              <dt>Discount {quote.promoCode ? `(${quote.promoCode})` : ""}</dt>
              <dd data-testid="quote-discount">
                {quote.discountPaise > 0 ? `-${formatInrFromPaise(quote.discountPaise)}` : "₹0"}
              </dd>
            </div>
            <div className="thrisus-checkout-line">
              <dt>Shipping</dt>
              <dd data-testid="quote-shipping">
                {quote.shippingPaise === 0 ? "Free" : formatInrFromPaise(quote.shippingPaise)}
              </dd>
            </div>
            <div className="thrisus-checkout-line">
              <dt>COD Handling Fee</dt>
              <dd data-testid="quote-cod-fee">{formatInrFromPaise(quote.codFeePaise)}</dd>
            </div>
            <div className="thrisus-checkout-line">
              <dt>Taxes</dt>
              <dd>Inclusive of all taxes</dd>
            </div>
            <div className="thrisus-checkout-line thrisus-checkout-line--total">
              <dt>Server-Verified Total</dt>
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
              {busy ? "Locking Stock..." : "Reserve Stock for 15 Minutes"}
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

          {/* Step 3: Order Creation & Payment Execution */}
          <div className="thrisus-checkout-payment-panel" data-testid="checkout-payment-panel">
            <h3 style={{ margin: "1rem 0 0.375rem" }}>
              {quote.paymentMethod === "cod"
                ? "Confirm Cash on Delivery Order"
                : "Complete Prepaid Payment (Razorpay Test Mode)"}
            </h3>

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

            {quote.paymentMethod === "cod" ? (
              <>
                <p className="thrisus-address-card__lines" style={{ marginBottom: "0.75rem" }}>
                  Server-verified COD total: <strong>{formatInrFromPaise(quote.totalPaise)}</strong>{" "}
                  (includes {formatInrFromPaise(quote.codFeePaise)} COD handling fee). Pay by cash or UPI upon delivery.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  fullWidth
                  disabled={busy || paymentPhase === "creating"}
                  onClick={handleConfirmCodOrder}
                  data-testid="checkout-confirm-cod-btn"
                >
                  {busy ? "Confirming COD Order..." : `Confirm COD Order (${formatInrFromPaise(quote.totalPaise)})`}
                </Button>
              </>
            ) : !previewRzpOrder ? (
              <>
                <p className="thrisus-address-card__lines" style={{ marginBottom: "0.75rem" }}>
                  Total payable via Razorpay: <strong>{formatInrFromPaise(quote.totalPaise)}</strong>. No card data is stored by THRISUS.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  fullWidth
                  disabled={busy || paymentPhase === "pending_verification"}
                  onClick={handleLaunchRazorpay}
                  data-testid={
                    paymentPhase === "failed"
                      ? "checkout-retry-payment-btn"
                      : "checkout-pay-razorpay-btn"
                  }
                >
                  {busy
                    ? "Preparing Payment..."
                    : paymentPhase === "failed"
                    ? `Retry Razorpay Payment (${formatInrFromPaise(quote.totalPaise)})`
                    : `Pay ${formatInrFromPaise(quote.totalPaise)} with Razorpay`}
                </Button>
              </>
            ) : null}
          </div>
        </section>
      ) : null}

      <details className="auth-card" data-testid="checkout-policy-blockers">
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>
          Provisional Delivery, COD &amp; Reservation Rules (Pending Client Sign-Off)
        </summary>
        <ul className="thrisus-admin-audit-list" style={{ marginTop: "0.75rem" }}>
          {UNRESOLVED_CHECKOUT_BLOCKERS.map((item) => (
            <li key={item.id}>
              <strong>{item.title}:</strong> {item.description}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
