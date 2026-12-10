import { NextResponse } from "next/server";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";
import { handleMonitoringApiError } from "@/lib/observability/api-helpers";
import { getAdminMonitoringSnapshot } from "@/lib/observability/service";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApiAccess("admin_access");
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const snapshot = await getAdminMonitoringSnapshot(auth.session);
    return NextResponse.json(
      { ok: true, snapshot },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleMonitoringApiError(err);
  }
}
