import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";
import { handleMonitoringApiError } from "@/lib/observability/api-helpers";
import { simulateStagingMonitoringEvent } from "@/lib/observability/service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAccess("manage_staff");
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
          code: "INVALID_BODY",
          message: "Request body must be valid JSON.",
        },
      },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();

  try {
    const simulation = await simulateStagingMonitoringEvent({
      session: auth.session,
      rawInput: body,
      requestId,
    });
    return NextResponse.json(
      { ok: true, simulation },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleMonitoringApiError(err);
  }
}
