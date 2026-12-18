export type OrderAlertEvent = "confirmed" | "dispatched" | "out_for_delivery";

export function normalizeIndianPhone(rawPhone: string | null | undefined): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D+/g, "");
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+${digits}`;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return `+${digits}`;
  }
  return null;
}

export function buildOrderAlertMessage(input: {
  event: OrderAlertEvent;
  orderNumber: string;
  customerName?: string | null;
  awbNumber?: string | null;
  courierName?: string | null;
  trackingUrl?: string | null;
}): string {
  const greeting = input.customerName?.trim()
    ? `Namaste ${input.customerName.trim()}, `
    : "Namaste, ";

  switch (input.event) {
    case "confirmed":
      return `${greeting}your THRISHU’S ORNAMENTS order #${input.orderNumber} is confirmed and being handcrafted for dispatch.`;
    case "dispatched": {
      const awbPart = input.awbNumber ? ` AWB: ${input.awbNumber}` : "";
      const courierPart = input.courierName ? ` via ${input.courierName}` : "";
      const trackPart = input.trackingUrl ? ` Track: ${input.trackingUrl}` : "";
      return `${greeting}your THRISHU’S ORNAMENTS order #${input.orderNumber} has shipped${courierPart}.${awbPart}.${trackPart}`.replace(
        "..",
        "."
      );
    }
    case "out_for_delivery": {
      const awbPart = input.awbNumber ? ` (AWB: ${input.awbNumber})` : "";
      return `${greeting}your THRISHU’S ORNAMENTS order #${input.orderNumber}${awbPart} is out for delivery today!`;
    }
  }
}

export function buildWhatsAppOrderUrl(input: {
  phone: string | null | undefined;
  event: OrderAlertEvent;
  orderNumber: string;
  customerName?: string | null;
  awbNumber?: string | null;
  courierName?: string | null;
  trackingUrl?: string | null;
}): string | null {
  const normalized = normalizeIndianPhone(input.phone);
  if (!normalized) return null;
  const waDigits = normalized.replace(/^\+/, "");
  const message = buildOrderAlertMessage(input);
  return `https://wa.me/${waDigits}?text=${encodeURIComponent(message)}`;
}
