import { notFound } from "next/navigation";
import { z } from "zod";
import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { AdminProductEditorClient } from "@/components/admin/AdminProductEditorClient";
import {
  getAdminProductDetail,
  listAdminCategories,
} from "@/lib/admin/catalog-service";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export default async function AdminProductEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const access = await requireAdminPageAccess(
    "catalog_read",
    `/admin/catalog/${id}`
  );
  if (access.status === "forbidden") {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="catalog_read"
      />
    );
  }

  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const [product, categories] = await Promise.all([
    getAdminProductDetail(access.session, id).catch(() => null),
    listAdminCategories(access.session).catch(() => []),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <AdminProductEditorClient
      canWrite={hasAdminPermission(access.staffRole, "catalog_write")}
      categories={categories}
      initialProduct={product}
    />
  );
}
