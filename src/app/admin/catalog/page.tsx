import { AdminCatalogWorkspace } from "@/components/admin/AdminCatalogWorkspace";
import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import {
  listAdminCategories,
  listAdminProducts,
} from "@/lib/admin/catalog-service";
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

  const [categories, productPage] = await Promise.all([
    listAdminCategories(access.session).catch(() => []),
    listAdminProducts(access.session, {
      q: q || undefined,
      status: statusParam,
      categoryId: categoryId || undefined,
      page,
    }).catch(() => ({
      items: [],
      total: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
    })),
  ]);

  const normalizedStatus: "all" | CatalogStatus =
    statusParam === "draft" ||
    statusParam === "active" ||
    statusParam === "archived"
      ? statusParam
      : "all";

  return (
    <div className="thrisus-admin-stack">
      <div className="thrisus-account-header">
        <div>
          <h1>Catalog Management</h1>
          <p className="auth-lead">
            Create, edit, publish, archive, and manage product variants &amp;
            Cloudinary assets.
          </p>
        </div>
      </div>

      <AdminCatalogWorkspace
        canWrite={canWrite}
        initialCategories={categories}
        initialProducts={productPage.items}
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
    </div>
  );
}
