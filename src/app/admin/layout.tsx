import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminCommandShell } from "@/components/admin/AdminCommandShell";
import { getAdminShellCounts } from "@/lib/admin/command-center-service";
import { requireAdminPageAccess } from "@/lib/admin/guards";
import "./admin.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "THRISHU’S Operations Admin",
  description: "Protected internal operations workspace for THRISHU’S ORNAMENTS staff.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function AdminLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const access = await requireAdminPageAccess("admin_access", "/admin");
  const displayName =
    access.session.profile?.display_name ?? access.session.user.email ?? "Staff";
  const counts = await getAdminShellCounts(access.staffRole).catch(() => undefined);

  return (
    <AdminCommandShell
      staffRole={access.staffRole}
      displayName={displayName}
      counts={counts}
    >
      {children}
    </AdminCommandShell>
  );
}
