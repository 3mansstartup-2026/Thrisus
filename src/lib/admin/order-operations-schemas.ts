import { z } from "zod";
import type { OrderState, PaymentState, RefundState } from "../orders/state-machine";
import type {
  CodReconciliationStatusValue,
  ShipmentEventSource,
  ShipmentStatusValue,
} from "../shipping/types";

export const ADMIN_ORDER_OPS_ROLES = [
  "owner",
  "fulfillment",
  "support",
] as const;

export type AdminOrderOpsRole = (typeof ADMIN_ORDER_OPS_ROLES)[number];

export const ADMIN_ORDER_ACTIONS = [
  "advance_processing",
  "add_note",
  "escalate_refund_or_cancel",
  "cancel_order",
] as const;

export type AdminOrderAction = (typeof ADMIN_ORDER_ACTIONS)[number];

export const ADMIN_ORDER_SEARCH_FIELDS = [
  "all",
  "order_number",
  "postal_code",
  "phone_last4",
] as const;

export const ORDER_FILTER_STATUSES = [
  "draft",
  "pending_payment",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "payment_failed",
  "return_requested",
  "returned",
  "refunded",
] as const;

export const PAYMENT_FILTER_STATUSES = [
  "unpaid",
  "authorized",
  "captured",
  "failed",
] as const;

export const SHIPMENT_FILTER_STATUSES = [
  "unassigned",
  "not_created",
  "label_created",
  "pickup_scheduled",
  "in_transit",
  "delivered",
  "exception",
  "rto",
] as const;

export const ADMIN_ORDER_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function canRoleAccessAdminOrders(role: string | null | undefined): boolean {
  return (
    role === "owner" ||
    role === "fulfillment" ||
    role === "support"
  );
}

export function canRolePerformAdminOrderAction(
  role: string | null | undefined,
  action: AdminOrderAction
): boolean {
  if (!canRoleAccessAdminOrders(role)) {
    return false;
  }
  switch (action) {
    case "advance_processing":
      return role === "owner" || role === "fulfillment";
    case "add_note":
      return role === "owner" || role === "fulfillment" || role === "support";
    case "escalate_refund_or_cancel":
      return role === "owner" || role === "support";
    case "cancel_order":
      return role === "owner";
    default:
      return false;
  }
}

export function sanitizeOrderSearchToken(raw: string | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/[,().*%\\'"]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 64);
}

export function maskPhoneForSearchList(phone: string | null | undefined): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length < 4) return "Protected";
  return `******${digits.slice(-4)}`;
}

export function maskRecipientForSearchList(
  name: string | null | undefined
): string {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return "Customer";
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) {
    return parts[0]!.length > 2 ? `${parts[0]!.slice(0, 2)}***` : parts[0]!;
  }
  return `${parts[0]} ${parts[parts.length - 1]!.charAt(0)}.`;
}

export const adminOrderListQuerySchema = z
  .object({
    q: z.string().trim().max(64).optional(),
    searchField: z.enum(ADMIN_ORDER_SEARCH_FIELDS).default("all"),
    orderStatus: z.enum(ORDER_FILTER_STATUSES).optional(),
    paymentStatus: z.enum(PAYMENT_FILTER_STATUSES).optional(),
    shipmentStatus: z.enum(SHIPMENT_FILTER_STATUSES).optional(),
    paymentMethod: z.enum(["prepaid", "cod"]).optional(),
    reconciliationOnly: z.enum(["true", "false"]).optional(),
    dateFrom: z
      .string()
      .trim()
      .regex(ISO_DATE_REGEX, "Invalid dateFrom (expected YYYY-MM-DD).")
      .optional(),
    dateTo: z
      .string()
      .trim()
      .regex(ISO_DATE_REGEX, "Invalid dateTo (expected YYYY-MM-DD).")
      .optional(),
    sortBy: z
      .enum(["created_at", "total_paise", "status"])
      .default("created_at"),
    sortDir: z.enum(["asc", "desc"]).default("desc"),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    pageSize: z.coerce.number().int().min(10).max(50).default(20),
  })
  .strict();

export type AdminOrderListQueryInput = z.infer<
  typeof adminOrderListQuerySchema
>;

export const adminOrderActionRequestSchema = z
  .object({
    action: z.enum(ADMIN_ORDER_ACTIONS),
    note: z.string().trim().max(280).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (
      val.action === "add_note" &&
      (!val.note || val.note.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["note"],
        message: "Operational note must be at least 3 characters.",
      });
    }
    if (
      val.action === "escalate_refund_or_cancel" &&
      (!val.note || val.note.trim().length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["note"],
        message:
          "Escalation reason must be at least 5 characters so the owner can review.",
      });
    }
  });

export type AdminOrderActionRequestInput = z.infer<
  typeof adminOrderActionRequestSchema
>;

export interface AdminOrderListItemDTO {
  orderId: string;
  orderNumber: string;
  createdAt: string;
  updatedAt: string;
  orderStatus: OrderState;
  paymentMethod: "prepaid" | "cod";
  paymentStatus: PaymentState;
  totalPaise: number;
  currency: "INR";
  postalCode: string;
  city: string;
  state: string;
  maskedRecipient: string;
  maskedPhone: string;
  customerType: "registered" | "guest";
  itemCount: number;
  needsReconciliation: boolean;
  reconciliationReason: string | null;
  shipmentStatus: ShipmentStatusValue | null;
  awbNumber: string | null;
  courierName: string | null;
  codReconciliationStatus: CodReconciliationStatusValue | null;
}

export interface AdminOrderListResultDTO {
  isPreviewMode: boolean;
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  orders: AdminOrderListItemDTO[];
}

export interface AdminOrderDetailItemDTO {
  id: string;
  productId: string;
  variantId: string;
  sku: string;
  productSlug: string;
  productTitle: string;
  sizeLabel: string | null;
  colorLabel: string | null;
  unitPricePaise: number;
  mrpPaise: number;
  quantity: number;
  lineTotalPaise: number;
}

export interface AdminOrderDetailPaymentDTO {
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

export interface AdminOrderDetailRefundDTO {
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

export interface AdminOrderDetailHistoryDTO {
  id: string;
  fromStatus: OrderState | null;
  toStatus: OrderState;
  source: string;
  reasonCode: string | null;
  note: string | null;
  isCustomerVisible: boolean;
  actorUserId: string | null;
  createdAt: string;
}

export interface AdminOrderDetailShipmentDTO {
  shipmentId: string;
  status: ShipmentStatusValue;
  providerOrderId: string | null;
  providerShipmentId: string | null;
  awbNumber: string | null;
  courierName: string | null;
  trackingUrl: string | null;
  labelUrl: string | null;
  providerStatusCode: number | null;
  providerStatusLabel: string | null;
  packageWeightGrams: number;
  packageLengthCm: number;
  packageBreadthCm: number;
  packageHeightCm: number;
  codExpectedPaise: number;
  codReportedPaise: number | null;
  codReconciliationStatus: CodReconciliationStatusValue;
  attemptCount: number;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  needsReconciliation: boolean;
  reconciliationReason: string | null;
  latestEventAt: string | null;
  pickupScheduledAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  updatedAt: string;
  events: Array<{
    id: string;
    source: ShipmentEventSource;
    providerStatusCode: number | null;
    providerStatusLabel: string | null;
    mappedStatus: ShipmentStatusValue | null;
    location: string | null;
    activity: string | null;
    eventTimestamp: string | null;
    createdAt: string;
  }>;
}

export interface AdminOrderDetailAuditDTO {
  id: string;
  actorRole: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  requestId: string;
  summary: Record<string, unknown>;
  createdAt: string;
}

export interface AdminOrderDetailDTO {
  orderId: string;
  orderNumber: string;
  quoteId: string;
  customerType: "registered" | "guest";
  customerEmail: string | null;
  paymentMethod: "prepaid" | "cod";
  orderStatus: OrderState;
  paymentStatus: PaymentState;
  currency: "INR";
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  codFeePaise: number;
  taxPaise: number;
  totalPaise: number;
  promoCode: string | null;
  needsReconciliation: boolean;
  reconciliationReason: string | null;
  codVerifiedAt: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  deliveryAddress: {
    recipientName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: "IN";
  };
  items: AdminOrderDetailItemDTO[];
  payments: AdminOrderDetailPaymentDTO[];
  refunds: AdminOrderDetailRefundDTO[];
  history: AdminOrderDetailHistoryDTO[];
  shipment: AdminOrderDetailShipmentDTO | null;
  auditEvents: AdminOrderDetailAuditDTO[];
  permissions: {
    canAdvanceProcessing: boolean;
    canDispatchShipment: boolean;
    canAddNote: boolean;
    canEscalateRefundOrCancel: boolean;
    canCancelOrder: boolean;
  };
  shiprocketConfigReady: boolean;
}
