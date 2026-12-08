import { NextResponse, type NextRequest } from "next/server";
import { handleAdminCatalogError } from "@/lib/admin/api-errors";
import {
  listAdminProducts,
  upsertAdminProduct,
} from "@/lib/admin/catalog-service";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiAccess("catalog_read");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const rawQuery: Record<string, string> = {};
  for (const [k, v] of searchParams.entries()) {
    rawQuery[k] = v;
  }

  try {
    const result = await listAdminProducts(auth.session, rawQuery);
    return NextResponse.json(
      { ok: true, ...result },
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
    const product = await upsertAdminProduct(auth.session, null, body);
    return NextResponse.json(
      { ok: true, product },
      { status: 201, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}
