import "server-only";
import {
  buildOrderAlertMessage,
  normalizeIndianPhone,
  type OrderAlertEvent,
} from "./order-alert-formatters";

export type OrderAlertDeliveryStatus =
  | "sent"
  | "skipped_unconfigured"
  | "skipped_invalid_phone"
  | "failed_non_blocking";

export interface OrderAlertResult {
  ok: boolean;
  status: OrderAlertDeliveryStatus;
  message: string;
}

export async function sendOrderLifecycleAlert(input: {
  event: OrderAlertEvent;
  orderNumber: string;
  phone: string | null | undefined;
  customerName?: string | null;
  awbNumber?: string | null;
  courierName?: string | null;
  trackingUrl?: string | null;
}): Promise<OrderAlertResult> {
  const message = buildOrderAlertMessage(input);
  const recipient = normalizeIndianPhone(input.phone);
  if (!recipient) {
    return { ok: false, status: "skipped_invalid_phone", message };
  }

  const apiKey = process.env.TEXTBEE_API_KEY?.trim();
  const deviceId = process.env.TEXTBEE_DEVICE_ID?.trim();
  if (!apiKey || !deviceId) {
    return { ok: true, status: "skipped_unconfigured", message };
  }

  try {
    const res = await fetch("https://api.textbee.dev/api/v1/gateway/send-sms", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        recipients: [recipient],
        deviceId,
        simSlotIndex: 0,
        message,
      }),
    });

    if (!res.ok) {
      return { ok: false, status: "failed_non_blocking", message };
    }

    return { ok: true, status: "sent", message };
  } catch {
    return { ok: false, status: "failed_non_blocking", message };
  }
}
