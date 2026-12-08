import { NextResponse } from "next/server";
import { handleAdminCatalogError } from "@/lib/admin/api-errors";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";
import { exportCatalogCsvForAdmin } from "@/lib/admin/operations-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApiAccess("catalog_read");
  if (!auth.ok) return auth.response;

  try {
    const { csv } = await exportCatalogCsvForAdmin(auth.session);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        ...ADMIN_RESPONSE_HEADERS,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="thrisus-catalog-export.csv"',
      },
    });
  } catch (err) {
    return handleAdminCatalogError(err);
  }
}
