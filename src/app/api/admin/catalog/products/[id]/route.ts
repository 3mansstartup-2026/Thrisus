import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { handleAdminCatalogError } from "@/lib/admin/api-errors";
import {
  getAdminProductDetail,
  transitionAdminProductStatus,
  upsertAdminProduct,
} from "@/lib/admin/catalog-service";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";

export const dynamic = "force-dynamic";

const statusOnlySchema = z
  .object({
    status: z.enum(["draft", "active", "archived"]),
  })
  .strict();

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAccess("catalog_read");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_ID", message: "Invalid product ID." } },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  try {
    const product = await getAdminProductDetail(auth.session, id);
    if (!product) {
      return NextResponse.json(
        { ok: false, error: { code: "NOT_FOUND", message: "Product not found." } },
        { status: 404, headers: ADMIN_RESPONSE_HEADERS }
      );
    }
    return NextResponse.json(
      { ok: true, product },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}

export async function PATCH(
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
    const statusCheck = statusOnlySchema.safeParse(body);
    const product = statusCheck.success
      ? await transitionAdminProductStatus(
          auth.session,
          id,
          statusCheck.data.status
        )
      : await upsertAdminProduct(auth.session, id, body);

    return NextResponse.json(
      { ok: true, product },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}
