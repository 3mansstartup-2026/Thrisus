import { NextResponse, type NextRequest } from "next/server";
import {
  handleShippingApiError,
  SHIPPING_PUBLIC_HEADERS,
} from "@/lib/shipping/api-helpers";
import { getCustomerOrderTracking } from "@/lib/shipping/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await context.params;
  try {
    const tracking = await getCustomerOrderTracking(orderId);
    return NextResponse.json(
      { ok: true, tracking },
      { status: 200, headers: SHIPPING_PUBLIC_HEADERS }
    );
  } catch (err) {
    return handleShippingApiError(err);
  }
}
