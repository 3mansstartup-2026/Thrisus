import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";
import { handleShippingApiError } from "@/lib/shipping/api-helpers";
import { syncShipmentTracking } from "@/lib/shipping/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ shipmentId: string }> }
) {
  const auth = await requireAdminApiAccess("orders_fulfill");
  if (!auth.ok) {
    return auth.response;
  }

  const { shipmentId } = await context.params;
  let body: unknown = {};
  const contentLength = request.headers.get("content-length");
  if (contentLength !== "0") {
    try {
      const text = await request.text();
      if (text.trim().length > 0) {
        body = JSON.parse(text);
      }
    } catch {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Request body must be valid JSON.",
          },
        },
        { status: 400, headers: ADMIN_RESPONSE_HEADERS }
      );
    }
  }

  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();

  try {
    const result = await syncShipmentTracking({
      shipmentId,
      rawInput: body,
      session: auth.session,
      requestId,
    });

    return NextResponse.json(
      {
        ok: true,
        disposition: result.disposition,
        shipment: result.shipment,
      },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleShippingApiError(err, { adminHeaders: true });
  }
}
