"use client";

import type { ReactNode } from "react";
import { AdminCommandShell } from "@/components/admin/AdminCommandShell";
import type { AdminShellCountsDTO } from "@/lib/admin/command-center-service";
import type { StaffRole } from "@/types/database.types";

export interface AdminShellProps {
  staffRole: StaffRole;
  displayName: string;
  counts?: AdminShellCountsDTO;
  children: ReactNode;
}

/**
 * Distinct operations shell for /admin.
 * Delegates to the desktop-first AdminCommandShell while keeping AdminShell exports intact.
 */
export function AdminShell({
  staffRole,
  displayName,
  counts,
  children,
}: AdminShellProps) {
  return (
    <AdminCommandShell
      staffRole={staffRole}
      displayName={displayName}
      counts={counts}
    >
      {children}
    </AdminCommandShell>
  );
}
