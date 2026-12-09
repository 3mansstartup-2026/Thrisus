import { NextResponse, type NextRequest } from "next/server";
import {
  handleOrderApiError,
  ORDER_RESPONSE_HEADERS,
} from "@/lib/orders/api-helpers";
import { getAuthorizedOrderById } from "@/lib/orders/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await context.params;
  try {
    const order = await getAuthorizedOrderById(orderId);
    return NextResponse.json(
      { ok: true, order },
      { status: 200, headers: ORDER_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleOrderApiError(err);
  }
}
