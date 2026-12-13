"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { AuditEventDTO } from "@/lib/admin/audit";
import {
  getAllowedPermissions,
  ROLE_LABELS,
  STAFF_ROLES,
} from "@/lib/admin/permissions";
import type { StaffRole } from "@/types/database.types";

export interface AdminSettingsWorkspaceProps {
  staffRole: StaffRole;
  canManageStaff: boolean;
  initialEvents: AuditEventDTO[];
  readiness: {
    supabase: boolean;
    razorpay: boolean;
    shiprocket: boolean;
    cloudinary: boolean;
  };
}

export function AdminSettingsWorkspace({
  staffRole,
  canManageStaff,
  initialEvents,
  readiness,
}: AdminSettingsWorkspaceProps) {
  const [actionFilter, setActionFilter] = useState("");
  const [targetFilter, setTargetFilter] = useState("all");

  const filteredEvents = useMemo(() => {
    const q = actionFilter.trim().toLowerCase();
    return initialEvents.filter((ev) => {
      if (targetFilter !== "all" && ev.targetType !== targetFilter) return false;
      if (
        q &&
        !ev.action.toLowerCase().includes(q) &&
        !(ev.actorUserId ?? "").toLowerCase().includes(q) &&
        !JSON.stringify(ev.summary).toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [initialEvents, actionFilter, targetFilter]);

  const targetTypes = Array.from(
    new Set(initialEvents.map((e) => e.targetType))
  );

  return (
    <div className="thrisus-settings-page" data-testid="admin-settings-workspace">
      <div className="thrisus-settings-head">
        <div>
          <p className="thrisus-settings-eyebrow">Governance &amp; Diagnostics</p>
          <h1>Staff RBAC, Audit Trail &amp; System Health</h1>
          <p className="thrisus-settings-subtitle">
            Signed in with role <strong>{ROLE_LABELS[staffRole]}</strong>.
          </p>
        </div>
        {canManageStaff ? (
          <Link href="/admin/staff" className="thrisus-settings-primary-btn">
            Manage Staff Assignments ↗
          </Link>
        ) : null}
      </div>

      {/* Live Integration Readiness */}
      <section className="thrisus-settings-kpi-grid" aria-label="Integration readiness">
        {(
          [
            { key: "supabase", label: "Supabase DB & Auth", ok: readiness.supabase },
            { key: "razorpay", label: "Razorpay Gateway", ok: readiness.razorpay },
            { key: "shiprocket", label: "Shiprocket Logistics", ok: readiness.shiprocket },
            { key: "cloudinary", label: "Cloudinary Media", ok: readiness.cloudinary },
          ] as const
        ).map((item) => (
          <article key={item.key} className="thrisus-settings-card">
            <span className="thrisus-settings-label">{item.label}</span>
            <strong
              className={`thrisus-settings-status ${
                item.ok
                  ? "thrisus-settings-status--ok"
                  : "thrisus-settings-status--warn"
              }`}
            >
              {item.ok ? "Configured ✓" : "Preview / Offline"}
            </strong>
          </article>
        ))}
      </section>

      {/* Owner-Gated Staff Role Matrix */}
      <section className="thrisus-settings-panel" aria-label="Staff RBAC Matrix">
        <div className="thrisus-settings-panel__head">
          <h2>Plan §6A Role Permission Matrix</h2>
          {!canManageStaff ? (
            <span className="smoke-badge">Read-Only View</span>
          ) : (
            <span className="smoke-badge">Owner Controls Active</span>
          )}
        </div>
        <div className="thrisus-settings-table-wrap">
          <table className="thrisus-settings-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Capabilities</th>
              </tr>
            </thead>
            <tbody>
              {STAFF_ROLES.map((role) => (
                <tr key={role}>
                  <td>
                    <strong>{ROLE_LABELS[role]}</strong> (<code>{role}</code>)
                  </td>
                  <td>
                    <div className="thrisus-settings-caps">
                      {getAllowedPermissions(role).map((cap) => (
                        <span key={cap} className="smoke-badge">
                          {cap}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Filterable Immutable Audit Trail */}
      <section className="thrisus-settings-panel" aria-label="Immutable audit logs">
        <div className="thrisus-settings-panel__head">
          <h2>Immutable Staff Audit Trail</h2>
          <Link href="/admin/audit" className="smoke-action-link">
            Full Audit Log ↗
          </Link>
        </div>

        <div className="thrisus-settings-filters">
          <input
            type="search"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder="Filter by action, actor ID, or summary..."
            aria-label="Filter audit logs"
          />
          <select
            value={targetFilter}
            onChange={(e) => setTargetFilter(e.target.value)}
            aria-label="Filter by target type"
          >
            <option value="all">All Targets</option>
            {targetTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {filteredEvents.length === 0 ? (
          <p className="thrisus-settings-empty">
            No matching audit log events recorded.
          </p>
        ) : (
          <ul className="thrisus-settings-audit-list">
            {filteredEvents.map((ev) => (
              <li key={ev.id} className="thrisus-settings-audit-item">
                <div className="thrisus-settings-audit-item__head">
                  <strong>{ev.action}</strong>
                  <span className="smoke-badge">{ev.targetType}</span>
                  <span>
                    {new Date(ev.createdAt).toLocaleString("en-IN", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </span>
                </div>
                <pre className="thrisus-settings-json">
                  {JSON.stringify(ev.summary, null, 2)}
                </pre>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
