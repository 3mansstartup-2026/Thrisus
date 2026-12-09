import { z } from "zod";

const textEncoder = new TextEncoder();

/**
 * Constant-time string comparison for Shiprocket `x-api-key` webhook headers.
 */
export function verifyShiprocketWebhookKey(
  providedHeader: string | null | undefined,
  expectedSecret: string | null | undefined
): boolean {
  const provided = providedHeader?.trim() ?? "";
  const expected = expectedSecret?.trim() ?? "";

  if (expected.length < 8 || provided.length === 0) {
    return false;
  }

  const left = textEncoder.encode(provided);
  const right = textEncoder.encode(expected);

  if (left.length !== right.length) {
    return false;
  }

  let diff = 0;
  for (let i = 0; i < left.length; i++) {
    diff |= left[i]! ^ right[i]!;
  }
  return diff === 0;
}

export const shiprocketAuthResponseSchema = z
  .object({
    token: z.string().trim().min(10),
  })
  .passthrough();

export const shiprocketServiceabilityCourierSchema = z
  .object({
    courier_company_id: z.number().int().positive(),
    courier_name: z.string().trim().min(1),
    cod: z.union([z.number(), z.boolean()]).optional(),
    rate: z.number().nonnegative().optional(),
    estimated_delivery_days: z.union([z.string(), z.number()]).optional(),
  })
  .passthrough();

export const shiprocketServiceabilityResponseSchema = z
  .object({
    status: z.number().optional(),
    data: z
      .object({
        available_courier_companies: z
          .array(shiprocketServiceabilityCourierSchema)
          .default([]),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const shiprocketCreateOrderResponseSchema = z
  .object({
    order_id: z.union([z.number().int().positive(), z.string().trim().min(1)]),
    shipment_id: z.union([z.number().int().positive(), z.string().trim().min(1)]),
    status: z.string().optional(),
    status_code: z.number().int().optional(),
    awb_code: z.string().trim().nullable().optional(),
    courier_company_id: z.union([z.number().int(), z.string()]).nullable().optional(),
    courier_name: z.string().trim().nullable().optional(),
  })
  .passthrough();

export const shiprocketAssignAwbResponseSchema = z
  .object({
    awb_assign_status: z.number().int().optional(),
    message: z.string().optional(),
    response: z
      .object({
        data: z
          .object({
            awb_code: z.string().trim().min(1),
            courier_company_id: z.number().int().positive().optional(),
            courier_name: z.string().trim().min(1).optional(),
            shipment_id: z.union([z.number().int(), z.string()]).optional(),
            order_id: z.union([z.number().int(), z.string()]).optional(),
          })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const shiprocketPickupResponseSchema = z
  .object({
    pickup_status: z.number().int().optional(),
    response: z
      .object({
        pickup_scheduled_date: z.string().optional(),
        pickup_token_number: z.string().optional(),
        data: z.string().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const shiprocketLabelResponseSchema = z
  .object({
    label_created: z.number().int().optional(),
    label_url: z.string().url().optional(),
    response: z.string().optional(),
  })
  .passthrough();

export const shiprocketTrackActivitySchema = z
  .object({
    date: z.string().optional(),
    status: z.string().optional(),
    activity: z.string().optional(),
    location: z.string().optional(),
    "sr-status": z.union([z.string(), z.number()]).optional(),
    "sr-status-label": z.string().optional(),
  })
  .passthrough();

export const shiprocketTrackAwbResponseSchema = z
  .object({
    tracking_data: z
      .object({
        track_status: z.number().int().optional(),
        shipment_status: z.number().int().optional(),
        track_url: z.string().optional(),
        shipment_track: z
          .array(
            z
              .object({
                awb_code: z.string().optional(),
                courier_name: z.string().optional(),
                current_status: z.string().optional(),
                shipment_id: z.union([z.number(), z.string()]).optional(),
                order_id: z.union([z.number(), z.string()]).optional(),
                delivered_date: z.string().optional(),
                cod_charges: z.union([z.number(), z.string()]).optional(),
              })
              .passthrough()
          )
          .optional(),
        shipment_track_activities: z
          .array(shiprocketTrackActivitySchema)
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const shiprocketWebhookScanSchema = z
  .object({
    date: z.string().optional(),
    status: z.string().optional(),
    activity: z.string().optional(),
    location: z.string().optional(),
    "sr-status": z.union([z.string(), z.number()]).optional(),
    "sr-status-label": z.string().optional(),
  })
  .passthrough();

export const shiprocketWebhookPayloadSchema = z
  .object({
    awb: z.string().trim().min(1).optional(),
    awb_code: z.string().trim().min(1).optional(),
    shipment_id: z.union([z.number().int(), z.string().trim().min(1)]).optional(),
    sr_order_id: z.union([z.number().int(), z.string().trim().min(1)]).optional(),
    order_id: z.string().trim().min(1).optional(),
    current_status: z.string().trim().min(1),
    current_status_id: z.union([z.number().int(), z.string().trim()]).optional(),
    shipment_status: z.string().trim().optional(),
    shipment_status_id: z
      .union([z.number().int(), z.string().trim()])
      .optional(),
    current_timestamp: z.string().trim().optional(),
    courier_name: z.string().trim().optional(),
    tracking_url: z.string().trim().optional(),
    etd: z.string().trim().optional(),
    event_id: z.string().trim().optional(),
    cod_amount: z.union([z.number(), z.string()]).optional(),
    collected_amount: z.union([z.number(), z.string()]).optional(),
    amount_collected: z.union([z.number(), z.string()]).optional(),
    scans: z.array(shiprocketWebhookScanSchema).optional(),
  })
  .passthrough()
  .refine(
    (data) => Boolean(data.awb || data.awb_code || data.shipment_id),
    {
      message: "Webhook payload must include an AWB or shipment_id",
    }
  );

export type ShiprocketWebhookPayload = z.infer<
  typeof shiprocketWebhookPayloadSchema
>;

export function parseShiprocketStatusCode(
  rawCode: number | string | null | undefined
): number | null {
  if (typeof rawCode === "number" && Number.isInteger(rawCode)) {
    return rawCode;
  }
  if (typeof rawCode === "string" && /^\d+$/.test(rawCode.trim())) {
    return Number.parseInt(rawCode.trim(), 10);
  }
  return null;
}

/**
 * Normalizes explicit webhook COD collection amounts (in INR rupees per
 * Shiprocket conventions) to integer paise. Ignores boolean COD flags (`cod: 1`).
 */
export function extractCodReportedPaise(params: {
  cod_amount?: number | string | null;
  collected_amount?: number | string | null;
  amount_collected?: number | string | null;
}): number | null {
  const candidates = [
    params.collected_amount,
    params.amount_collected,
    params.cod_amount,
  ];

  for (const candidate of candidates) {
    if (candidate === undefined || candidate === null || candidate === "") {
      continue;
    }
    const parsed =
      typeof candidate === "number"
        ? candidate
        : Number.parseFloat(String(candidate).trim());
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 10000000) {
      return Math.round(parsed * 100);
    }
  }

  return null;
}

export function normalizeEventTimestamp(
  rawTimestamp: string | null | undefined
): string | null {
  if (!rawTimestamp || !rawTimestamp.trim()) {
    return null;
  }
  const trimmed = rawTimestamp.trim();
  const parsed = Date.parse(trimmed);
  if (Number.isFinite(parsed)) {
    return new Date(parsed).toISOString();
  }
  return null;
}

export async function computeShipmentEventFingerprint(params: {
  source: string;
  awb?: string | null;
  providerShipmentId?: string | null;
  statusCode?: number | null;
  statusLabel?: string | null;
  eventTimestamp?: string | null;
  eventId?: string | null;
}): Promise<string> {
  const canonical = [
    "shiprocket",
    params.source.trim().toLowerCase(),
    params.eventId?.trim() ?? "",
    params.awb?.trim() ?? "",
    params.providerShipmentId?.trim() ?? "",
    params.statusCode !== undefined && params.statusCode !== null
      ? String(params.statusCode)
      : "",
    params.statusLabel?.trim().toUpperCase() ?? "",
    params.eventTimestamp?.trim() ?? "",
  ].join("|");

  const digest = await crypto.subtle.digest(
    "SHA-256",
    textEncoder.encode(canonical)
  );
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i]!.toString(16).padStart(2, "0");
  }
  return hex;
}

export function maskAwbForSummary(awb: string | null | undefined): string | null {
  const trimmed = awb?.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 4) return "****";
  return `***${trimmed.slice(-4)}`;
}

export function redactShiprocketDiagnostic(
  input: string | null | undefined,
  fallback = "Shiprocket operation failed safely."
): string {
  if (!input) return fallback;
  const cleaned = input
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]")
    .replace(/\b(?:\+?91[-\s]?)?[6-9]\d{9}\b/g, "[REDACTED_PHONE]")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return fallback;
  return cleaned.slice(0, 200);
}

export interface BuildShiprocketAdhocOrderInput {
  orderNumber: string;
  createdAtIso: string;
  pickupLocation: string;
  paymentMethod: "prepaid" | "cod";
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  codFeePaise: number;
  taxPaise: number;
  totalPaise: number;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  customerEmail: string;
  weightGrams: number;
  lengthCm: number;
  breadthCm: number;
  heightCm: number;
  items: Array<{
    title: string;
    sku: string;
    quantity: number;
    unitPricePaise: number;
  }>;
}

export interface ShiprocketAdhocOrderPayload {
  order_id: string;
  order_date: string;
  pickup_location: string;
  billing_customer_name: string;
  billing_last_name: string;
  billing_address: string;
  billing_address_2: string;
  billing_city: string;
  billing_pincode: string;
  billing_state: string;
  billing_country: string;
  billing_email: string;
  billing_phone: string;
  shipping_is_billing: boolean;
  order_items: Array<{
    name: string;
    sku: string;
    units: number;
    selling_price: number;
    discount: number;
    tax: number;
  }>;
  payment_method: "COD" | "Prepaid";
  shipping_charges: number;
  giftwrap_charges: number;
  transaction_charges: number;
  total_discount: number;
  sub_total: number;
  length: number;
  breadth: number;
  height: number;
  weight: number;
}

function formatShiprocketOrderDate(isoString: string): string {
  const ms = Date.parse(isoString);
  const dt = Number.isFinite(ms) ? new Date(ms) : new Date();
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  const hh = String(dt.getUTCHours()).padStart(2, "0");
  const min = String(dt.getUTCMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export function buildShiprocketAdhocOrderPayload(
  input: BuildShiprocketAdhocOrderInput
): ShiprocketAdhocOrderPayload {
  const parts = input.recipientName.trim().split(/\s+/);
  const firstName = (parts[0] || "Customer").slice(0, 60);
  const lastName = parts.slice(1).join(" ").slice(0, 60);

  const normalizedPhone = input.phone.replace(/\D/g, "").slice(-10);

  // Shiprocket computes collectable COD amount as:
  // sub_total + shipping_charges + giftwrap_charges + transaction_charges - total_discount
  // Keeping integer paise arithmetic exact ensures COD amount matches orders.total_paise.
  const subtotalRupees = Number((input.subtotalPaise / 100).toFixed(2));
  const discountRupees = Number((input.discountPaise / 100).toFixed(2));
  const shippingRupees = Number((input.shippingPaise / 100).toFixed(2));
  const transactionRupees = Number(
    ((input.codFeePaise + input.taxPaise) / 100).toFixed(2)
  );

  return {
    order_id: input.orderNumber,
    order_date: formatShiprocketOrderDate(input.createdAtIso),
    pickup_location: input.pickupLocation,
    billing_customer_name: firstName,
    billing_last_name: lastName,
    billing_address: input.line1.slice(0, 190),
    billing_address_2: (input.line2 ?? "").slice(0, 190),
    billing_city: input.city.slice(0, 80),
    billing_pincode: input.postalCode,
    billing_state: input.state.slice(0, 80),
    billing_country: "India",
    billing_email: input.customerEmail,
    billing_phone: normalizedPhone,
    shipping_is_billing: true,
    order_items: input.items.map((item) => ({
      name: item.title.slice(0, 120),
      sku: item.sku.slice(0, 64),
      units: item.quantity,
      selling_price: Number((item.unitPricePaise / 100).toFixed(2)),
      discount: 0,
      tax: 0,
    })),
    payment_method: input.paymentMethod === "cod" ? "COD" : "Prepaid",
    shipping_charges: shippingRupees,
    giftwrap_charges: 0,
    transaction_charges: transactionRupees,
    total_discount: discountRupees,
    sub_total: subtotalRupees,
    length: input.lengthCm,
    breadth: input.breadthCm,
    height: input.heightCm,
    // Shiprocket weight unit is kilograms (minimum typically 0.05 kg, convert integer grams exactly)
    weight: Number((input.weightGrams / 1000).toFixed(3)),
  };
}
