import { AdminSettingsWorkspace } from "@/components/admin/AdminSettingsWorkspace";
import { listAuditEventsForStaff } from "@/lib/admin/audit";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import {
  getCloudinaryServerEnv,
  getRazorpayServerEnv,
  getShiprocketServerEnv,
} from "@/lib/env.server";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const access = await requireAdminPageAccess("admin_access", "/admin/settings");
  const events = await listAuditEventsForStaff(50).catch(() => []);

  const readiness = {
    supabase: hasPublicSupabaseEnv(),
    razorpay: Boolean(getRazorpayServerEnv()),
    shiprocket: Boolean(getShiprocketServerEnv()),
    cloudinary: Boolean(getCloudinaryServerEnv()),
  };

  return (
    <AdminSettingsWorkspace
      staffRole={access.staffRole}
      canManageStaff={hasAdminPermission(access.staffRole, "manage_staff")}
      initialEvents={events}
      readiness={readiness}
    />
  );
}
