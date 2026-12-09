import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { AdminMonitoringWorkspace } from "@/components/admin/AdminMonitoringWorkspace";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { getAdminMonitoringSnapshot } from "@/lib/observability/service";

export const dynamic = "force-dynamic";

export default async function AdminMonitoringPage() {
  const access = await requireAdminPageAccess("admin_access", "/admin/monitoring");
  if (access.status === "forbidden") {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="admin_access"
      />
    );
  }

  const snapshot = await getAdminMonitoringSnapshot(access.session);

  return (
    <AdminMonitoringWorkspace
      initialSnapshot={snapshot}
      canSimulate={
        hasAdminPermission(access.staffRole, "manage_staff") &&
        snapshot.environment !== "production"
      }
    />
  );
}
