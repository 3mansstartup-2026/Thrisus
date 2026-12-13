import { NextResponse, type NextRequest } from "next/server";
import { searchAdminCommandCenter } from "@/lib/admin/command-center-service";
import { ADMIN_RESPONSE_HEADERS, requireAdminApiAccess } from "@/lib/admin/guards";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiAccess("admin_access");
  if (!auth.ok) {
    return auth.response;
  }

  const q = request.nextUrl.searchParams.get("q") ?? "";
  const results = await searchAdminCommandCenter({
    session: auth.session,
    query: q,
  });

  return NextResponse.json(
    { ok: true, results },
    { status: 200, headers: ADMIN_RESPONSE_HEADERS }
  );
}
