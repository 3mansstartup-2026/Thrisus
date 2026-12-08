import type {
  CheckoutAddressInput,
  PinDeliveryPolicyResult,
  QuoteComputedLineItem,
} from "./pricing";

export interface CartLineItemDTO {
  variantId: string;
  productId: string;
  productSlug: string;
  sku: string;
  title: string;
  sizeLabel: string | null;
  colorLabel: string | null;
  unitPricePaise: number;
  mrpPaise: number;
  lineTotalPaise: number;
  quantity: number;
  availableQuantity: number;
  inStock: boolean;
}

export interface CartDTO {
  cartId: string | null;
  ownerType: "customer" | "guest" | "preview";
  isPreviewMode: boolean;
  items: CartLineItemDTO[];
  totalQuantity: number;
  subtotalPaise: number;
  currency: "INR";
  warnings: string[];
  duplicate?: boolean;
}

export interface CheckoutQuoteDTO {
  quoteId: string;
  quoteToken?: string;
  cartId: string;
  isPreviewMode: boolean;
  currency: "INR";
  status: "active" | "reserved" | "consumed" | "expired";
  expiresAt: string;
  lineItems: QuoteComputedLineItem[];
  subtotalPaise: number;
  discountPaise: number;
  promoCode: string | null;
  shippingPaise: number;
  codFeePaise: number;
  codFeePreviewPaise: number;
  taxPaise: number;
  taxTreatment: "inclusive_pending_gst_schedule";
  totalPaise: number;
  paymentMethod: "prepaid" | "cod";
  codEligible: boolean;
  codIneligibleReason: string | null;
  pinPolicy: PinDeliveryPolicyResult;
  freeShippingThresholdPaise: number;
  address: CheckoutAddressInput & { country: "IN" };
}

export interface CheckoutReservationDTO {
  quoteId: string;
  status: "reserved";
  reservedExpiresAt: string;
  itemCount: number;
  duplicate: boolean;
  isPreviewMode: boolean;
}
