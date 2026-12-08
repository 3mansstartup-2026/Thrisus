import { AdminDeniedView } from "@/components/admin/AdminDeniedView";
import { StaffManagementClient } from "@/components/admin/StaffManagementClient";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import { listStaffMembersForOwner } from "@/lib/admin/staff-service";

export const dynamic = "force-dynamic";

export default async function AdminStaffPage() {
  const access = await requireAdminPageAccess("manage_staff", "/admin/staff");
  if (access.status === "forbidden") {
    return (
      <AdminDeniedView
        staffRole={access.staffRole}
        requiredCapability="manage_staff"
      />
    );
  }

  const members = await listStaffMembersForOwner(access.session).catch(() => []);

  return (
    <div className="thrisus-admin-stack">
      <div className="thrisus-account-header">
        <div>
          <h1>Staff Access &amp; Provisioning</h1>
          <p className="auth-lead">
            Owner-only role management backed by server-enforced{" "}
            <code>staff_members</code> and audited changes.
          </p>
        </div>
      </div>

      <StaffManagementClient members={members} />
    </div>
  );
}
