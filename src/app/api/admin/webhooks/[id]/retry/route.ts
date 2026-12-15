import { NextResponse, type NextRequest } from "next/server";
import { handleAdminCatalogError } from "@/lib/admin/api-errors";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";
import { retryWebhookEventForOwner } from "@/lib/admin/webhook-ops-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAccess("manage_staff");
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();

  try {
    const webhookEvent = await retryWebhookEventForOwner(
      auth.session,
      id,
      requestId
    );
    return NextResponse.json(
      { ok: true, webhookEvent },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}
