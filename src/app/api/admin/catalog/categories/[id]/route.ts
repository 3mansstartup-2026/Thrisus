import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { handleAdminCatalogError } from "@/lib/admin/api-errors";
import {
  setAdminCategoryActive,
  upsertAdminCategory,
} from "@/lib/admin/catalog-service";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAccess("catalog_write");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_ID", message: "Invalid category ID." } },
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

  try {
    if (
      Object.keys(body).length === 1 &&
      typeof body.active === "boolean"
    ) {
      const category = await setAdminCategoryActive(auth.session, id, body.active);
      return NextResponse.json(
        { ok: true, category },
        { status: 200, headers: ADMIN_RESPONSE_HEADERS }
      );
    }

    const category = await upsertAdminCategory(auth.session, id, body);
    return NextResponse.json(
      { ok: true, category },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}
