import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { listAuditEventsForStaff } from "@/lib/admin/audit";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";
import { auditQuerySchema } from "@/lib/admin/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiAccess("audit_read_own");
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);
    const { limit } = auditQuerySchema.parse({
      limit: searchParams.get("limit") ?? undefined,
    });
    const events = await listAuditEventsForStaff(limit);

    return NextResponse.json(
      { ok: true, role: auth.session.staffRole, events },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "INVALID_QUERY",
            message: err.issues[0]?.message ?? "Invalid audit query.",
          },
        },
        { status: 400, headers: ADMIN_RESPONSE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "AUDIT_UNAVAILABLE",
          message: "Unable to load audit events.",
        },
      },
      { status: 503, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}
