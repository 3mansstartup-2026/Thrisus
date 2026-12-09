import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { handleAdminCatalogError } from "@/lib/admin/api-errors";
import {
  attachAdminProductImage,
  deleteAdminProductImage,
  reorderAdminProductImages,
} from "@/lib/admin/catalog-service";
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
    await attachAdminProductImage(auth.session, id, body);
    return NextResponse.json(
      { ok: true },
      { status: 201, headers: ADMIN_RESPONSE_HEADERS }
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
    await reorderAdminProductImages(auth.session, id, body);
    return NextResponse.json(
      { ok: true },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAccess("catalog_write");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const imageId = new URL(request.url).searchParams.get("imageId");

  if (
    !z.string().uuid().safeParse(id).success ||
    !z.string().uuid().safeParse(imageId).success
  ) {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_ID", message: "Invalid product or image ID." } },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  try {
    await deleteAdminProductImage(auth.session, id, imageId!);
    return NextResponse.json(
      { ok: true },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}
