import { NextResponse, type NextRequest } from "next/server";
import { handleAdminCatalogError } from "@/lib/admin/api-errors";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";
import {
  adjustVariantStockAtomic,
  listInventorySnapshot,
} from "@/lib/admin/operations-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApiAccess("catalog_read");
  if (!auth.ok) return auth.response;

  try {
    const snapshot = await listInventorySnapshot(auth.session);
    return NextResponse.json(
      { ok: true, ...snapshot },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAccess("inventory_adjust");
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
    const result = await adjustVariantStockAtomic(auth.session, body);
    return NextResponse.json(
      { ok: true, adjustment: result },
      { status: result.duplicate ? 200 : 201, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}
