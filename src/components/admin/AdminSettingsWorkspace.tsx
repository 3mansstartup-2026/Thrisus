"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { AuditEventDTO } from "@/lib/admin/audit";
import { formatAuditEventSummary } from "@/lib/admin/event-summary";
import type { AdminWebhookEventDTO } from "@/lib/admin/webhook-ops-service";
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
  initialWebhookEvents?: AdminWebhookEventDTO[];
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
  initialWebhookEvents = [],
  readiness,
}: AdminSettingsWorkspaceProps) {
  const [actionFilter, setActionFilter] = useState("");
  const [targetFilter, setTargetFilter] = useState("all");
  const [webhookEvents, setWebhookEvents] =
    useState<AdminWebhookEventDTO[]>(initialWebhookEvents);
  const [webhookStatusFilter, setWebhookStatusFilter] = useState<string>("all");
  const [retryingWebhookId, setRetryingWebhookId] = useState<string | null>(null);
  const [webhookFeedback, setWebhookFeedback] = useState<string | null>(null);

  const filteredWebhooks = useMemo(() => {
    if (webhookStatusFilter === "all") return webhookEvents;
    return webhookEvents.filter((w) => w.processingStatus === webhookStatusFilter);
  }, [webhookEvents, webhookStatusFilter]);

  async function handleRetryWebhook(eventId: string) {
    setRetryingWebhookId(eventId);
    setWebhookFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/webhooks/${encodeURIComponent(eventId)}/retry`,
        { method: "POST" }
      );
      const raw: unknown = await res.json();
      const json = raw as {
        ok?: boolean;
        webhookEvent?: AdminWebhookEventDTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.webhookEvent) {
        setWebhookFeedback(json.error?.message ?? "Webhook replay failed.");
        return;
      }
      setWebhookEvents((prev) =>
        prev.map((item) => (item.id === eventId ? json.webhookEvent! : item))
      );
      setWebhookFeedback(
        `Replayed ${json.webhookEvent.provider} event (${json.webhookEvent.processingStatus}).`
      );
    } catch {
      setWebhookFeedback("Network error while replaying webhook event.");
    } finally {
      setRetryingWebhookId(null);
    }
  }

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

      {/* Owner-Gated Webhook Events & Replay Monitor */}
      {canManageStaff ? (
        <section
          className="thrisus-settings-panel"
          aria-label="Webhook events and replay monitor"
          data-testid="admin-webhook-replay-panel"
        >
          <div className="thrisus-settings-panel__head">
            <h2>Webhook Events &amp; Replay Monitor</h2>
            <select
              value={webhookStatusFilter}
              onChange={(e) => setWebhookStatusFilter(e.target.value)}
              aria-label="Filter webhook events by status"
            >
              <option value="all">All ({webhookEvents.length})</option>
              <option value="failed">Failed</option>
              <option value="processed">Processed</option>
              <option value="ignored_duplicate">Ignored</option>
            </select>
          </div>

          {webhookFeedback ? (
            <p className="auth-alert auth-alert-success" role="status">
              {webhookFeedback}
            </p>
          ) : null}

          {filteredWebhooks.length === 0 ? (
            <p className="thrisus-settings-empty">
              No Razorpay or Shiprocket webhook events recorded for this filter.
            </p>
          ) : (
            <div className="thrisus-settings-table-wrap">
              <table className="thrisus-settings-table">
                <thead>
                  <tr>
                    <th>Provider &amp; Event</th>
                    <th>Status</th>
                    <th>Attempts</th>
                    <th>Received</th>
                    <th>Replay</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredWebhooks.map((ev) => (
                    <tr key={ev.id}>
                      <td>
                        <strong>{ev.provider.toUpperCase()}</strong> · {ev.eventType}
                        <div className="thrisus-cmd-cell-sub">
                          <code>{ev.providerEventId}</code>
                          {ev.safeErrorCode ? ` • ${ev.safeErrorCode}` : ""}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`thrisus-status-badge thrisus-status-badge--${
                            ev.processingStatus === "processed"
                              ? "success"
                              : ev.processingStatus === "failed"
                              ? "danger"
                              : "neutral"
                          }`}
                        >
                          {ev.processingStatus}
                        </span>
                      </td>
                      <td className="thrisus-tabular">{ev.attemptCount}</td>
                      <td>
                        {new Date(ev.receivedAt).toLocaleString("en-IN", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </td>
                      <td>
                        <button
                          type="button"
                          disabled={retryingWebhookId === ev.id}
                          className="thrisus-cmd-outline-btn"
                          onClick={() => void handleRetryWebhook(ev.id)}
                          data-testid={`admin-webhook-retry-${ev.id}`}
                        >
                          {retryingWebhookId === ev.id ? "Retrying..." : "Retry Event"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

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
                <p style={{ margin: "0.35rem 0 0", fontSize: "0.9rem" }}>
                  {formatAuditEventSummary(ev.action, ev.summary)}
                </p>
                <details style={{ marginTop: "0.4rem" }}>
                  <summary style={{ cursor: "pointer", fontSize: "0.8rem", opacity: 0.8 }}>
                    View structured event JSON
                  </summary>
                  <pre className="thrisus-settings-json">
                    {JSON.stringify(ev.summary, null, 2)}
                  </pre>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
