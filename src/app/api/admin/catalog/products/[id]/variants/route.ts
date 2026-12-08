import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { handleAdminCatalogError } from "@/lib/admin/api-errors";
import { createOrUpdateAdminVariant } from "@/lib/admin/catalog-service";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAccess("catalog_write");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_ID", message: "Invalid product ID." } },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_BODY", message: "Invalid JSON payload." } },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  const variantId =
    typeof body.variantId === "string" && z.string().uuid().safeParse(body.variantId).success
      ? body.variantId
      : null;

  const payload = { ...body };
  delete payload.variantId;

  try {
    await createOrUpdateAdminVariant(auth.session, id, variantId, payload);
    return NextResponse.json(
      { ok: true },
      { status: variantId ? 200 : 201, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}
