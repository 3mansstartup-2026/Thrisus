import { NextResponse, type NextRequest } from "next/server";
import {
  handleOrderApiError,
  ORDER_RESPONSE_HEADERS,
} from "@/lib/orders/api-helpers";
import { processRazorpayWebhook } from "@/lib/payments/razorpay";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let rawBody: string;
  try {
    // Must read the exact unparsed body string for HMAC-SHA256 verification
    rawBody = await request.text();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INVALID_WEBHOOK_BODY",
          message: "Unable to read raw webhook payload.",
        },
      },
      { status: 400, headers: ORDER_RESPONSE_HEADERS }
    );
  }

  try {
    const result = await processRazorpayWebhook({
      rawBody,
      signatureHeader: request.headers.get("x-razorpay-signature"),
      eventIdHeader: request.headers.get("x-razorpay-event-id"),
    });

    return NextResponse.json(
      {
        ok: true,
        duplicate: result.duplicate,
        processingStatus: result.processingStatus,
        eventId: result.eventId,
      },
      { status: 200, headers: ORDER_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleOrderApiError(err);
  }
}
