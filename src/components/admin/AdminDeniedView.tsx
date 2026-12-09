import Link from "next/link";
import { ROLE_LABELS } from "@/lib/admin/permissions";
import type { StaffRole } from "@/types/database.types";

export function AdminDeniedView({
  staffRole,
  requiredCapability,
}: {
  staffRole: StaffRole;
  requiredCapability: string;
}) {
  return (
    <section
      className="auth-card thrisus-admin-card"
      aria-labelledby="admin-denied-heading"
      data-testid="admin-denied-view"
    >
      <h1 id="admin-denied-heading">403 — Restricted Admin Area</h1>
      <p className="auth-lead">
        Your current role (<strong>{ROLE_LABELS[staffRole]}</strong>) does not
        include permission for <strong>{requiredCapability}</strong>.
      </p>
      <Link href="/admin" className="smoke-action-link">
        Return to Operations Overview
      </Link>
    </section>
  );
}
