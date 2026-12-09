import { NextResponse, type NextRequest } from "next/server";
import { logStructuredEvent } from "@/lib/observability/logger";
import {
  handleShippingApiError,
  SHIPPING_PUBLIC_HEADERS,
} from "@/lib/shipping/api-helpers";
import { processShiprocketWebhook } from "@/lib/shipping/service";

export const dynamic = "force-dynamic";

/**
 * Neutral logistics webhook endpoint (`/api/webhooks/logistics`) to comply with
 * Shiprocket's webhook URL validation rules (no `shiprocket`, `kartrocket`, `sr`, `kr` substrings).
 */
export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    logStructuredEvent({
      level: "warn",
      event: "shiprocket.webhook_body_unreadable",
      route: "/api/webhooks/logistics",
      requestId,
      provider: "shiprocket",
      status: 400,
      safeErrorCode: "INVALID_WEBHOOK_BODY",
    });
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INVALID_WEBHOOK_BODY",
          message: "Unable to read webhook request payload.",
        },
      },
      { status: 400, headers: SHIPPING_PUBLIC_HEADERS }
    );
  }

  try {
    const result = await processShiprocketWebhook({
      rawBody,
      apiKeyHeader: request.headers.get("x-api-key"),
      requestId,
    });

    return NextResponse.json(
      {
        ok: true,
        duplicate: result.duplicate,
        processingStatus: result.processingStatus,
        eventFingerprint: result.eventFingerprint,
        ...(result.reason ? { reason: result.reason } : {}),
      },
      { status: 200, headers: SHIPPING_PUBLIC_HEADERS }
    );
  } catch (err) {
    return handleShippingApiError(err);
  }
}
