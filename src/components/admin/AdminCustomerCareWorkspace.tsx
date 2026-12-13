"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { CloseIcon } from "@/components/ui/icons";
import type {
  AdminCustomer360DTO,
  AdminCustomerSummaryDTO,
  SupportTicketDTO,
} from "@/lib/admin/crm-service";

export interface AdminCustomerCareWorkspaceProps {
  initialCustomers: AdminCustomerSummaryDTO[];
  initialTickets: SupportTicketDTO[];
  isPreviewMode: boolean;
}

export function AdminCustomerCareWorkspace({
  initialCustomers,
  initialTickets,
  isPreviewMode,
}: AdminCustomerCareWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<"customers" | "tickets">(
    "customers"
  );
  const [searchQ, setSearchQ] = useState("");
  const [topicFilter, setTopicFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Customer 360 drawer state
  const [drawerCustomer, setDrawerCustomer] =
    useState<AdminCustomer360DTO | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);

  // Tickets state
  const [tickets, setTickets] = useState<SupportTicketDTO[]>(initialTickets);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(
    initialTickets[0]?.id ?? null
  );
  const [replyBody, setReplyBody] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [nextStatus, setNextStatus] =
    useState<SupportTicketDTO["status"]>("in_progress");

  // New inquiry quick form
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerContact, setNewCustomerContact] = useState("");
  const [newTopic, setNewTopic] =
    useState<SupportTicketDTO["topic"]>("bridal-stylist");
  const [newPriority, setNewPriority] =
    useState<SupportTicketDTO["priority"]>("normal");
  const [newInitialMessage, setNewInitialMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredCustomers = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return initialCustomers;
    return initialCustomers.filter(
      (c) =>
        c.displayName.toLowerCase().includes(q) ||
        (c.phone ?? "").toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
    );
  }, [initialCustomers, searchQ]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (topicFilter !== "all" && t.topic !== topicFilter) return false;
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      return true;
    });
  }, [tickets, topicFilter, statusFilter]);

  const selectedTicket =
    tickets.find((t) => t.id === selectedTicketId) ?? filteredTickets[0] ?? null;

  async function openCustomer360(customerId: string) {
    setDrawerLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/customers/${encodeURIComponent(customerId)}`,
        { cache: "no-store" }
      );
      const raw: unknown = await res.json();
      const json = raw as {
        ok?: boolean;
        profile360?: AdminCustomer360DTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.profile360) {
        setError(json.error?.message ?? "Unable to load Customer 360 profile.");
        return;
      }
      setDrawerCustomer(json.profile360);
    } catch {
      setError("Network error while loading Customer 360.");
    } finally {
      setDrawerLoading(false);
    }
  }

  async function handleCreateTicket(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: newCustomerName.trim(),
          customerContact: newCustomerContact.trim(),
          topic: newTopic,
          priority: newPriority,
          initialMessage: newInitialMessage.trim(),
        }),
      });
      const raw: unknown = await res.json();
      const json = raw as {
        ok?: boolean;
        ticket?: SupportTicketDTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.ticket) {
        setError(json.error?.message ?? "Unable to log inquiry ticket.");
        return;
      }
      setTickets((prev) => [json.ticket!, ...prev]);
      setSelectedTicketId(json.ticket.id);
      setNewCustomerName("");
      setNewCustomerContact("");
      setNewInitialMessage("");
      setNotice(`Logged ticket ${json.ticket.ticketNumber}.`);
    } catch {
      setError("Network error while creating ticket.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePostReply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedTicket) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/tickets/${encodeURIComponent(selectedTicket.id)}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            body: replyBody.trim(),
            isInternalNote,
            nextStatus,
          }),
        }
      );
      const raw: unknown = await res.json();
      const json = raw as {
        ok?: boolean;
        message?: SupportTicketDTO["messages"][number];
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.message) {
        setError(json.error?.message ?? "Unable to post ticket message.");
        return;
      }
      setTickets((prev) =>
        prev.map((t) =>
          t.id === selectedTicket.id
            ? {
                ...t,
                status: nextStatus,
                messages: [...t.messages, json.message!],
              }
            : t
        )
      );
      setReplyBody("");
      setNotice("Reply saved.");
    } catch {
      setError("Network error while posting reply.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="thrisus-crm-page" data-testid="admin-customer-care">
      <div className="thrisus-crm-head">
        <div>
          <p className="thrisus-crm-eyebrow">CRM &amp; Concierge Desk</p>
          <h1>Customer Care 360 &amp; Bridal Stylist Desk</h1>
          <p className="thrisus-crm-subtitle">
            Search +91 profiles for lifetime spend, saved addresses, wishlist
            pieces, and bridal stylist / order support threads.
          </p>
        </div>
        <div className="thrisus-crm-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "customers"}
            className={`thrisus-crm-tab${
              activeTab === "customers" ? " thrisus-crm-tab--active" : ""
            }`}
            onClick={() => setActiveTab("customers")}
          >
            Customer 360 ({initialCustomers.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "tickets"}
            className={`thrisus-crm-tab${
              activeTab === "tickets" ? " thrisus-crm-tab--active" : ""
            }`}
            onClick={() => setActiveTab("tickets")}
          >
            Bridal &amp; Support Inbox ({tickets.length})
          </button>
        </div>
      </div>

      {isPreviewMode ? (
        <p className="auth-alert" role="status">
          Preview CRM Mode: live profiles and support tickets appear once
          staging Supabase keys are connected.
        </p>
      ) : null}
      {error ? (
        <p className="auth-alert auth-alert-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="auth-alert auth-alert-success" role="status">
          {notice}
        </p>
      ) : null}

      {activeTab === "customers" ? (
        <section className="thrisus-crm-panel">
          <div className="thrisus-crm-toolbar">
            <input
              type="search"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search by +91 mobile number, customer name, or ID..."
              aria-label="Search customers"
            />
          </div>

          {filteredCustomers.length === 0 ? (
            <p className="thrisus-crm-empty">
              No matching customer profiles found.
            </p>
          ) : (
            <div className="thrisus-crm-table-wrap">
              <table className="thrisus-crm-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>+91 Mobile</th>
                    <th>Orders</th>
                    <th>Lifetime Spend</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.displayName}</strong>
                      </td>
                      <td>{c.phone ?? "—"}</td>
                      <td className="thrisus-tabular">{c.orderCount}</td>
                      <td className="thrisus-tabular">
                        <strong>{formatInrFromPaise(c.lifetimeSpendPaise)}</strong>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="thrisus-crm-outline-btn"
                          disabled={drawerLoading}
                          onClick={() => void openCustomer360(c.id)}
                        >
                          Open 360°
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <div className="thrisus-crm-inbox-grid">
          <section className="thrisus-crm-panel">
            <h2>Inquiries &amp; Stylist Queue</h2>
            <div className="thrisus-crm-filters">
              <select
                value={topicFilter}
                onChange={(e) => setTopicFilter(e.target.value)}
                aria-label="Filter by topic"
              >
                <option value="all">All Topics</option>
                <option value="bridal-stylist">Bridal Stylist</option>
                <option value="order-support">Order Support</option>
                <option value="returns-exchange">Returns &amp; Exchange</option>
                <option value="general">General</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by ticket status"
              >
                <option value="all">All Statuses</option>
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </div>

            {filteredTickets.length === 0 ? (
              <p className="thrisus-crm-empty">No tickets in this queue.</p>
            ) : (
              <ul className="thrisus-crm-ticket-list">
                {filteredTickets.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      className={`thrisus-crm-ticket-card${
                        selectedTicket?.id === t.id
                          ? " thrisus-crm-ticket-card--active"
                          : ""
                      }`}
                      onClick={() => setSelectedTicketId(t.id)}
                    >
                      <div className="thrisus-crm-ticket-card__top">
                        <strong>{t.ticketNumber}</strong>
                        <span className="smoke-badge">{t.topic}</span>
                      </div>
                      <span>{t.customerName}</span>
                      <small>{t.customerContact} • {t.status}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form className="thrisus-crm-new-ticket" onSubmit={handleCreateTicket}>
              <h3>Log New Stylist / Support Inquiry</h3>
              <input
                type="text"
                required
                value={newCustomerName}
                onChange={(e) => setNewCustomerName(e.target.value)}
                placeholder="Customer Name"
              />
              <input
                type="text"
                required
                value={newCustomerContact}
                onChange={(e) => setNewCustomerContact(e.target.value)}
                placeholder="+91 Phone or Email"
              />
              <div className="thrisus-crm-row-2">
                <select
                  value={newTopic}
                  onChange={(e) =>
                    setNewTopic(e.target.value as SupportTicketDTO["topic"])
                  }
                >
                  <option value="bridal-stylist">Bridal Stylist</option>
                  <option value="order-support">Order Support</option>
                  <option value="returns-exchange">Returns</option>
                  <option value="general">General</option>
                </select>
                <select
                  value={newPriority}
                  onChange={(e) =>
                    setNewPriority(e.target.value as SupportTicketDTO["priority"])
                  }
                >
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <textarea
                rows={2}
                required
                value={newInitialMessage}
                onChange={(e) => setNewInitialMessage(e.target.value)}
                placeholder="Customer request or bridal styling note..."
              />
              <button
                type="submit"
                disabled={busy}
                className="thrisus-crm-primary-btn"
              >
                Create Ticket
              </button>
            </form>
          </section>

          <section className="thrisus-crm-panel">
            {selectedTicket ? (
              <>
                <div className="thrisus-crm-thread-head">
                  <div>
                    <h2>
                      {selectedTicket.ticketNumber} — {selectedTicket.customerName}
                    </h2>
                    <p className="thrisus-crm-subtitle">
                      {selectedTicket.customerContact} • {selectedTicket.topic} •{" "}
                      Priority: {selectedTicket.priority}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="thrisus-crm-outline-btn"
                    onClick={() =>
                      setReplyBody((prev) =>
                        `${prev ? `${prev} ` : ""}Goodwill privilege code: FESTIVE10 (10% off).`
                      )
                    }
                  >
                    + Insert Goodwill Coupon
                  </button>
                </div>

                <ul className="thrisus-crm-messages">
                  {selectedTicket.messages.map((m) => (
                    <li
                      key={m.id}
                      className={`thrisus-crm-msg${
                        m.isInternalNote ? " thrisus-crm-msg--internal" : ""
                      }`}
                    >
                      <div className="thrisus-crm-msg__meta">
                        <strong>
                          {m.senderRole}
                          {m.isInternalNote ? " (Internal Note)" : ""}
                        </strong>
                        <span>
                          {new Date(m.createdAt).toLocaleString("en-IN", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </span>
                      </div>
                      <p>{m.body}</p>
                    </li>
                  ))}
                </ul>

                <form className="thrisus-crm-reply-form" onSubmit={handlePostReply}>
                  <textarea
                    rows={3}
                    required
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="Write a concierge reply or internal staff note..."
                  />
                  <div className="thrisus-crm-reply-bar">
                    <label className="thrisus-crm-check">
                      <input
                        type="checkbox"
                        checked={isInternalNote}
                        onChange={(e) => setIsInternalNote(e.target.checked)}
                      />
                      <span>Internal Staff Note</span>
                    </label>
                    <select
                      value={nextStatus}
                      onChange={(e) =>
                        setNextStatus(e.target.value as SupportTicketDTO["status"])
                      }
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                    <button
                      type="submit"
                      disabled={busy}
                      className="thrisus-crm-primary-btn"
                    >
                      Send Reply
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <p className="thrisus-crm-empty">
                Select or log a ticket to view the conversation thread.
              </p>
            )}
          </section>
        </div>
      )}

      {/* 560px Customer 360 Slide-Over Drawer */}
      {drawerCustomer ? (
        <div
          className="thrisus-crm-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Customer 360 profile"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerCustomer(null);
          }}
        >
          <aside className="thrisus-crm-drawer">
            <div className="thrisus-crm-drawer__head">
              <div>
                <p className="thrisus-crm-eyebrow">Customer 360°</p>
                <h2>{drawerCustomer.customer.displayName}</h2>
              </div>
              <button
                type="button"
                className="thrisus-crm-drawer__close"
                aria-label="Close customer drawer"
                onClick={() => setDrawerCustomer(null)}
              >
                <CloseIcon width={18} height={18} />
              </button>
            </div>

            <div className="thrisus-crm-drawer__body">
              <section className="thrisus-crm-drawer__card">
                <p>
                  Phone: <strong>{drawerCustomer.customer.phone ?? "—"}</strong>
                </p>
                <p>
                  Total Orders:{" "}
                  <strong>{drawerCustomer.customer.orderCount}</strong> •
                  Lifetime Spend:{" "}
                  <strong className="thrisus-tabular">
                    {formatInrFromPaise(
                      drawerCustomer.customer.lifetimeSpendPaise
                    )}
                  </strong>
                </p>
              </section>

              <section className="thrisus-crm-drawer__card">
                <h3>Recent Orders</h3>
                {drawerCustomer.recentOrders.length === 0 ? (
                  <p className="thrisus-crm-empty">No orders placed yet.</p>
                ) : (
                  <ul className="thrisus-crm-drawer__list">
                    {drawerCustomer.recentOrders.map((o) => (
                      <li key={o.id}>
                        <Link href={`/admin/orders/${encodeURIComponent(o.id)}`}>
                          #{o.orderNumber} ({o.status})
                        </Link>
                        <strong className="thrisus-tabular">
                          {formatInrFromPaise(o.totalPaise)}
                        </strong>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="thrisus-crm-drawer__card">
                <h3>Saved Addresses</h3>
                {drawerCustomer.savedAddresses.length === 0 ? (
                  <p className="thrisus-crm-empty">No saved addresses.</p>
                ) : (
                  <ul className="thrisus-crm-drawer__list">
                    {drawerCustomer.savedAddresses.map((a) => (
                      <li key={a.id}>
                        <div>
                          <strong>{a.recipientName}</strong> ({a.phone})
                          <div>
                            {a.line1}, {a.city}, {a.state} — {a.postalCode}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="thrisus-crm-drawer__card">
                <h3>Saved Wishlist</h3>
                {drawerCustomer.wishlistItems.length === 0 ? (
                  <p className="thrisus-crm-empty">Wishlist is empty.</p>
                ) : (
                  <ul className="thrisus-crm-drawer__list">
                    {drawerCustomer.wishlistItems.map((w) => (
                      <li key={w.productId}>
                        <span>{w.title}</span>
                        <strong className="thrisus-tabular">
                          {formatInrFromPaise(w.pricePaise)}
                        </strong>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
