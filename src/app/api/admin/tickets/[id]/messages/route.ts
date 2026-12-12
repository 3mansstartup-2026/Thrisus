import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { addSupportTicketMessage } from "@/lib/admin/crm-service";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";

export const dynamic = "force-dynamic";

const postMessageSchema = z
  .object({
    body: z.string().trim().min(2).max(1000),
    isInternalNote: z.boolean().default(false),
    nextStatus: z
      .enum(["open", "in_progress", "resolved", "closed"])
      .optional(),
  })
  .strict();

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAccess("orders_read");
  if (!auth.ok) return auth.response;
  if (!canRoleAccessAdminOrders(auth.session.staffRole)) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Access denied." } },
      { status: 403, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_JSON", message: "Invalid JSON." } },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const parsed = postMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Invalid reply payload.",
        },
      },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  try {
    const message = await addSupportTicketMessage({
      session: auth.session,
      ticketId: id,
      ...parsed.data,
    });
    return NextResponse.json(
      { ok: true, message },
      { status: 201, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "REPLY_FAILED",
          message: err instanceof Error ? err.message : "Unable to post reply.",
        },
      },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}
