import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AdminCatalogError } from "@/lib/admin/catalog-service";
import { ADMIN_RESPONSE_HEADERS } from "@/lib/admin/guards";

export function handleAdminCatalogError(err: unknown): NextResponse {
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: err.issues[0]?.message ?? "Invalid input.",
        },
      },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  if (err instanceof AdminCatalogError) {
    const status =
      err.code === "FORBIDDEN"
        ? 403
        : err.code === "NOT_FOUND"
        ? 404
        : err.code === "VALIDATION_ERROR"
        ? 400
        : err.code === "CONFLICT"
        ? 409
        : 503;
    return NextResponse.json(
      { ok: false, error: { code: err.code, message: err.message } },
      { status, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "ADMIN_CATALOG_ERROR",
        message: "Unable to complete catalog operation.",
      },
    },
    { status: 500, headers: ADMIN_RESPONSE_HEADERS }
  );
}
