import { AdminCatalogStudio } from "@/components/admin/AdminCatalogStudio";
import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import {
  listAdminCategories,
  listAdminProducts,
} from "@/lib/admin/catalog-service";
import { getAdminCatalogStudioEnrichment } from "@/lib/admin/catalog-studio-service";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";
import type { CatalogStatus } from "@/types/database.types";

export const dynamic = "force-dynamic";

export default async function AdminCatalogOpsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const access = await requireAdminPageAccess("catalog_read", "/admin/catalog");
  if (access.status === "forbidden") {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="catalog_read"
      />
    );
  }

  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const statusParam = typeof params.status === "string" ? params.status : "all";
  const categoryId =
    typeof params.categoryId === "string" ? params.categoryId : "";
  const page = typeof params.page === "string" ? params.page : "1";

  const canWrite = hasAdminPermission(access.staffRole, "catalog_write");

  const categories = await listAdminCategories(access.session).catch(() => []);
  const productPage = await listAdminProducts(
    access.session,
    {
      q: q || undefined,
      status: statusParam,
      categoryId: categoryId || undefined,
      page,
    },
    categories
  ).catch(() => ({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  }));

  const enriched = await getAdminCatalogStudioEnrichment(
    access.session,
    productPage.items
  );

  const normalizedStatus: "all" | CatalogStatus =
    statusParam === "draft" ||
    statusParam === "active" ||
    statusParam === "archived"
      ? statusParam
      : "all";

  return (
    <AdminCatalogStudio
      canWrite={canWrite}
      initialCategories={categories}
      initialItems={enriched.items}
      initialStats={enriched.stats}
      pagination={{
        page: productPage.page,
        pageSize: productPage.pageSize,
        total: productPage.total,
        totalPages: productPage.totalPages,
      }}
      filters={{
        q,
        status: normalizedStatus,
        categoryId,
      }}
    />
  );
}
