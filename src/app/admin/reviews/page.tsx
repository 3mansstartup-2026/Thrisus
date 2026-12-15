import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { AdminReviewsWorkspace } from "@/components/admin/AdminReviewsWorkspace";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { listAdminReviewsForModeration } from "@/lib/admin/reviews-service";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  const access = await requireAdminPageAccess("reviews_moderate", "/admin/reviews");

  if (access.status === "forbidden") {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="reviews_moderate"
      />
    );
  }

  const data = await listAdminReviewsForModeration(access.session);

  return (
    <AdminReviewsWorkspace
      initialReviews={data.reviews}
      isPreviewMode={data.isPreviewMode}
    />
  );
}
