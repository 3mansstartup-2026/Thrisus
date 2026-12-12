import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminSupportTicket } from "@/lib/admin/crm-service";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";

export const dynamic = "force-dynamic";

const createTicketSchema = z
  .object({
    customerName: z.string().trim().min(2).max(100),
    customerContact: z.string().trim().min(3).max(120),
    topic: z.enum([
      "bridal-stylist",
      "order-support",
      "returns-exchange",
      "general",
    ]),
    priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
    initialMessage: z.string().trim().min(3).max(1000),
  })
  .strict();

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAccess("orders_read");
  if (!auth.ok) return auth.response;
  if (!canRoleAccessAdminOrders(auth.session.staffRole)) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Access denied." } },
      { status: 403, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_JSON", message: "Invalid JSON." } },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const parsed = createTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Invalid ticket payload.",
        },
      },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  try {
    const ticket = await createAdminSupportTicket({
      session: auth.session,
      ...parsed.data,
    });
    return NextResponse.json(
      { ok: true, ticket },
      { status: 201, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "TICKET_CREATE_FAILED",
          message: err instanceof Error ? err.message : "Unable to log ticket.",
        },
      },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}
