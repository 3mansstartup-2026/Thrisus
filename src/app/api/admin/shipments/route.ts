import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";
import { handleShippingApiError } from "@/lib/shipping/api-helpers";
import { dispatchOrderShipment } from "@/lib/shipping/service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAccess("orders_fulfill");
  if (!auth.ok) {
    return auth.response;
  }

  let body: unknown;
  try {
    body = await request.json();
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

  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();

  try {
    const result = await dispatchOrderShipment({
      rawInput: body,
      session: auth.session,
      requestId,
    });

    return NextResponse.json(
      {
        ok: true,
        duplicate: result.duplicate,
        shipment: result.shipment,
      },
      {
        status: result.duplicate ? 200 : 201,
        headers: ADMIN_RESPONSE_HEADERS,
      }
    );
  } catch (err) {
    return handleShippingApiError(err, { adminHeaders: true });
  }
}
