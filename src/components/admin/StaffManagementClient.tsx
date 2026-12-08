"use client";

import { useActionState } from "react";
import {
  provisionStaffAction,
  type AdminActionState,
} from "@/app/admin/actions";
import { ROLE_LABELS, STAFF_ROLES } from "@/lib/admin/permissions";
import type { StaffMemberSummaryDTO } from "@/lib/admin/staff-service";

const INITIAL_STATE: AdminActionState = {
  ok: true,
  error: null,
  message: null,
};

export function StaffManagementClient({
  members,
}: {
  members: StaffMemberSummaryDTO[];
}) {
  const [state, formAction, pending] = useActionState(
    provisionStaffAction,
    INITIAL_STATE
  );

  return (
    <div className="thrisus-admin-stack">
      <section className="auth-card thrisus-admin-card" aria-labelledby="provision-heading">
        <h2 id="provision-heading">Provision or update staff role</h2>
        <p className="auth-lead">
          Staff access is invitation/provisioning only—there is no public staff
          signup. Target user must already have an existing auth account.
        </p>

        <form action={formAction} className="auth-form" noValidate>
          <div className="auth-field">
            <label htmlFor="staff-identifier">Existing user email or UUID</label>
            <input
              id="staff-identifier"
              name="identifier"
              type="text"
              required
              placeholder="staff@example.com or user UUID"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="staff-role">Assigned role</label>
            <select id="staff-role" name="role" defaultValue="support" className="thrisus-admin-select">
              {STAFF_ROLES.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </div>

          <label className="thrisus-checkbox-row" htmlFor="staff-active">
            <input
              id="staff-active"
              name="active"
              type="checkbox"
              defaultChecked
            />
            <span>Active staff membership</span>
          </label>

          {state.error ? (
            <p className="auth-alert auth-alert-error" role="alert">
              {state.error}
            </p>
          ) : null}

          {state.message ? (
            <p className="auth-alert auth-alert-success" role="status">
              {state.message}
            </p>
          ) : null}

          <button
            type="submit"
            className="smoke-action-link auth-submit"
            disabled={pending}
          >
            {pending ? "Saving..." : "Save staff assignment"}
          </button>
        </form>
      </section>

      <section className="auth-card thrisus-admin-card" aria-labelledby="staff-list-heading">
        <h2 id="staff-list-heading">Current staff memberships ({members.length})</h2>
        <div className="thrisus-admin-table-wrap">
          <table className="thrisus-admin-table">
            <thead>
              <tr>
                <th>Staff Member</th>
                <th>Role</th>
                <th>Status</th>
                <th>User ID</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.userId}>
                  <td>{member.displayName}</td>
                  <td>{ROLE_LABELS[member.role]}</td>
                  <td>{member.active ? "Active" : "Inactive"}</td>
                  <td>
                    <code>{member.userId.slice(0, 8)}…</code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
