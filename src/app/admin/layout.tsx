import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requireAdminPageAccess } from "@/lib/admin/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "THRISUS Operations Admin",
  description: "Protected internal operations workspace for THRISUS staff.",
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

  return (
    <AdminShell staffRole={access.staffRole} displayName={displayName}>
      {children}
    </AdminShell>
  );
}
