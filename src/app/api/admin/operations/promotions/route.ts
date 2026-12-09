import { NextResponse, type NextRequest } from "next/server";
import { handleAdminCatalogError } from "@/lib/admin/api-errors";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";
import {
  createPromotion,
  listPromotions,
  togglePromotionActive,
} from "@/lib/admin/operations-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApiAccess("catalog_read");
  if (!auth.ok) return auth.response;

  try {
    const promotions = await listPromotions(auth.session);
    return NextResponse.json(
      { ok: true, promotions },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAccess("promotions_write");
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
    const promotion = await createPromotion(auth.session, body);
    return NextResponse.json(
      { ok: true, promotion },
      { status: 201, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApiAccess("promotions_write");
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
    const promotion = await togglePromotionActive(auth.session, body);
    return NextResponse.json(
      { ok: true, promotion },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}
