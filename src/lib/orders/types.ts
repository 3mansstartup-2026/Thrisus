import type { CheckoutAddressInput } from "@/lib/checkout/pricing";
import type { CustomerShipmentTrackingDTO } from "@/lib/shipping/types";
import type { OrderState, PaymentState, RefundState } from "./state-machine";

export interface OrderItemSnapshotDTO {
  id: string;
  productId: string;
  variantId: string;
  productSlug: string;
  sku: string;
  title: string;
  sizeLabel: string | null;
  colorLabel: string | null;
  unitPricePaise: number;
  mrpPaise: number;
  quantity: number;
  lineTotalPaise: number;
}

export interface OrderPaymentSummaryDTO {
  id: string;
  provider: "razorpay" | "cod";
  providerOrderId: string | null;
  providerPaymentId: string | null;
  amountPaise: number;
  currency: "INR";
  status: PaymentState;
  attemptNumber: number;
  signatureVerified: boolean;
  paymentMethodType: string | null;
  safeErrorCode: string | null;
  safeErrorMessage: string | null;
  authorizedAt: string | null;
  capturedAt: string | null;
  failedAt: string | null;
  createdAt: string;
}

export interface OrderRefundSummaryDTO {
  id: string;
  paymentId: string;
  provider: "razorpay" | "manual_cod";
  providerRefundId: string | null;
  amountPaise: number;
  currency: "INR";
  status: RefundState;
  reason: string | null;
  processedAt: string | null;
  createdAt: string;
}

export interface OrderStatusHistoryDTO {
  id: string;
  fromStatus: OrderState | null;
  toStatus: OrderState;
  source: string;
  reasonCode: string | null;
  note: string | null;
  createdAt: string;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  quoteId: string;
  isPreviewMode: boolean;
  paymentMethod: "prepaid" | "cod";
  status: OrderState;
  paymentStatus: PaymentState;
  currency: "INR";
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  codFeePaise: number;
  taxPaise: number;
  totalPaise: number;
  promoCode: string | null;
  postalCode: string;
  address: CheckoutAddressInput & { country: "IN" };
  items: OrderItemSnapshotDTO[];
  payments: OrderPaymentSummaryDTO[];
  refunds: OrderRefundSummaryDTO[];
  history: OrderStatusHistoryDTO[];
  canRetryPayment: boolean;
  needsReconciliation: boolean;
  confirmedAt: string | null;
  createdAt: string;
  updatedAt: string;
  shipment?: CustomerShipmentTrackingDTO | null;
}

export interface RazorpayClientCheckoutOrderDTO {
  orderId: string;
  orderNumber: string;
  razorpayOrderId: string;
  keyId: string;
  amountPaise: number;
  currency: "INR";
  isPreviewMode: boolean;
  prefillName: string;
  prefillContact: string;
}
