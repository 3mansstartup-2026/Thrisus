import { NextResponse, type NextRequest } from "next/server";
import { handleAdminCatalogError } from "@/lib/admin/api-errors";
import {
  listAdminCategories,
  upsertAdminCategory,
} from "@/lib/admin/catalog-service";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApiAccess("catalog_read");
  if (!auth.ok) return auth.response;

  try {
    const categories = await listAdminCategories(auth.session);
    return NextResponse.json(
      { ok: true, categories },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAccess("catalog_write");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_BODY", message: "Invalid JSON payload." } },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  try {
    const category = await upsertAdminCategory(auth.session, null, body);
    return NextResponse.json(
      { ok: true, category },
      { status: 201, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}
