import { AdminSettingsWorkspace } from "@/components/admin/AdminSettingsWorkspace";
import { listAuditEventsForStaff } from "@/lib/admin/audit";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { listWebhookEventsForOwner } from "@/lib/admin/webhook-ops-service";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import {
  getCloudinaryServerEnv,
  getRazorpayServerEnv,
  getShiprocketServerEnv,
} from "@/lib/env.server";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const access = await requireAdminPageAccess("admin_access", "/admin/settings");
  const canManageStaff = hasAdminPermission(access.staffRole, "manage_staff");
  const [events, webhookEvents] = await Promise.all([
    listAuditEventsForStaff(50).catch(() => []),
    canManageStaff
      ? listWebhookEventsForOwner(access.session, 40).catch(() => [])
      : Promise.resolve([]),
  ]);

  const readiness = {
    supabase: hasPublicSupabaseEnv(),
    razorpay: Boolean(getRazorpayServerEnv()),
    shiprocket: Boolean(getShiprocketServerEnv()),
    cloudinary: Boolean(getCloudinaryServerEnv()),
  };

  return (
    <AdminSettingsWorkspace
      staffRole={access.staffRole}
      canManageStaff={canManageStaff}
      initialEvents={events}
      initialWebhookEvents={webhookEvents}
      readiness={readiness}
    />
  );
}
