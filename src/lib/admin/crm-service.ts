import "server-only";
import { recordAdminAuditEvent } from "@/lib/admin/audit";
import type { AuthorizedAdminSession } from "@/lib/admin/guards";
import { canRoleAccessAdminOrders } from "@/lib/admin/order-operations-schemas";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface AdminCustomerSummaryDTO {
  id: string;
  displayName: string;
  phone: string | null;
  createdAt: string;
  orderCount: number;
  lifetimeSpendPaise: number;
}

export interface AdminCustomer360DTO {
  customer: AdminCustomerSummaryDTO;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    totalPaise: number;
    createdAt: string;
  }>;
  savedAddresses: Array<{
    id: string;
    recipientName: string;
    phone: string;
    line1: string;
    city: string;
    state: string;
    postalCode: string;
    isDefault: boolean;
  }>;
  wishlistItems: Array<{
    productId: string;
    title: string;
    slug: string;
    pricePaise: number;
  }>;
}

export interface SupportMessageDTO {
  id: string;
  ticketId: string;
  senderRole: string;
  body: string;
  isInternalNote: boolean;
  createdAt: string;
}

export interface SupportTicketDTO {
  id: string;
  ticketNumber: string;
  userId: string | null;
  orderId: string | null;
  topic: "bridal-stylist" | "order-support" | "returns-exchange" | "general";
  customerName: string;
  customerContact: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  priority: "low" | "normal" | "high" | "urgent";
  createdAt: string;
  messages: SupportMessageDTO[];
}

function getSafeAdminClient() {
  if (!hasPublicSupabaseEnv()) return null;
  try {
    return createSupabaseAdminClient();
  } catch {
    return null;
  }
}

function assertCrmRead(session: AuthorizedAdminSession) {
  if (
    !hasAdminPermission(session.staffRole, "orders_read") ||
    !canRoleAccessAdminOrders(session.staffRole)
  ) {
    throw new Error("FORBIDDEN");
  }
}

export async function listAdminCustomersAndTickets(
  session: AuthorizedAdminSession
): Promise<{
  customers: AdminCustomerSummaryDTO[];
  tickets: SupportTicketDTO[];
  isPreviewMode: boolean;
}> {
  assertCrmRead(session);
  const supabase = getSafeAdminClient();
  if (!supabase) {
    return { customers: [], tickets: [], isPreviewMode: true };
  }

  try {
    const [profilesRes, ordersRes, ticketsRes, messagesRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, display_name, phone, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("orders")
        .select("user_id, total_paise, status")
        .not("user_id", "is", null)
        .limit(500),
      supabase
        .from("support_tickets")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("support_messages")
        .select("*")
        .order("created_at", { ascending: true })
        .limit(200),
    ]);

    const spendByUser = new Map<string, { count: number; totalPaise: number }>();
    for (const o of ordersRes.data ?? []) {
      if (!o.user_id) continue;
      const cur = spendByUser.get(o.user_id) ?? { count: 0, totalPaise: 0 };
      cur.count += 1;
      if (o.status !== "cancelled" && o.status !== "refunded") {
        cur.totalPaise += o.total_paise;
      }
      spendByUser.set(o.user_id, cur);
    }

    const customers: AdminCustomerSummaryDTO[] = (profilesRes.data ?? []).map(
      (p) => {
        const stats = spendByUser.get(p.id) ?? { count: 0, totalPaise: 0 };
        return {
          id: p.id,
          displayName: p.display_name || "Customer",
          phone: p.phone,
          createdAt: p.created_at,
          orderCount: stats.count,
          lifetimeSpendPaise: stats.totalPaise,
        };
      }
    );

    const messagesByTicket = new Map<string, SupportMessageDTO[]>();
    for (const m of messagesRes.data ?? []) {
      const list = messagesByTicket.get(m.ticket_id) ?? [];
      list.push({
        id: m.id,
        ticketId: m.ticket_id,
        senderRole: m.sender_role,
        body: m.body,
        isInternalNote: m.is_internal_note,
        createdAt: m.created_at,
      });
      messagesByTicket.set(m.ticket_id, list);
    }

    const tickets: SupportTicketDTO[] = (ticketsRes.data ?? []).map((t) => ({
      id: t.id,
      ticketNumber: t.ticket_number,
      userId: t.user_id,
      orderId: t.order_id,
      topic: (t.topic as SupportTicketDTO["topic"]) ?? "general",
      customerName: t.customer_name,
      customerContact: t.customer_contact,
      status: (t.status as SupportTicketDTO["status"]) ?? "open",
      priority: (t.priority as SupportTicketDTO["priority"]) ?? "normal",
      createdAt: t.created_at,
      messages: messagesByTicket.get(t.id) ?? [],
    }));

    return { customers, tickets, isPreviewMode: false };
  } catch {
    return { customers: [], tickets: [], isPreviewMode: true };
  }
}

export async function getAdminCustomer360(
  session: AuthorizedAdminSession,
  customerId: string
): Promise<AdminCustomer360DTO | null> {
  assertCrmRead(session);
  const supabase = getSafeAdminClient();
  if (!supabase) return null;

  const [profileRes, ordersRes, addressesRes, wishlistRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, display_name, phone, created_at")
      .eq("id", customerId)
      .maybeSingle(),
    supabase
      .from("orders")
      .select("id, order_number, status, total_paise, created_at")
      .eq("user_id", customerId)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("addresses")
      .select(
        "id, recipient_name, phone, line1, city, state, postal_code, is_default"
      )
      .eq("user_id", customerId)
      .limit(10),
    supabase
      .from("wishlists")
      .select("wishlist_items(products(id, title, slug, price_paise))")
      .eq("user_id", customerId)
      .maybeSingle(),
  ]);

  if (!profileRes.data) return null;

  const recentOrders = (ordersRes.data ?? []).map((o) => ({
    id: o.id,
    orderNumber: o.order_number,
    status: o.status,
    totalPaise: o.total_paise,
    createdAt: o.created_at,
  }));

  const lifetimeSpendPaise = recentOrders.reduce(
    (sum, o) =>
      o.status !== "cancelled" && o.status !== "refunded"
        ? sum + o.totalPaise
        : sum,
    0
  );

  const rawWishlistItems =
    (wishlistRes.data?.wishlist_items as Array<{
      products: {
        id: string;
        title: string;
        slug: string;
        price_paise: number;
      } | null;
    }> | null) ?? [];

  return {
    customer: {
      id: profileRes.data.id,
      displayName: profileRes.data.display_name || "Customer",
      phone: profileRes.data.phone,
      createdAt: profileRes.data.created_at,
      orderCount: recentOrders.length,
      lifetimeSpendPaise,
    },
    recentOrders,
    savedAddresses: (addressesRes.data ?? []).map((a) => ({
      id: a.id,
      recipientName: a.recipient_name,
      phone: a.phone,
      line1: a.line1,
      city: a.city,
      state: a.state,
      postalCode: a.postal_code,
      isDefault: a.is_default,
    })),
    wishlistItems: rawWishlistItems
      .map((item) => item.products)
      .filter(
        (p): p is { id: string; title: string; slug: string; price_paise: number } =>
          Boolean(p)
      )
      .map((p) => ({
        productId: p.id,
        title: p.title,
        slug: p.slug,
        pricePaise: p.price_paise,
      })),
  };
}

export async function createAdminSupportTicket(params: {
  session: AuthorizedAdminSession;
  customerName: string;
  customerContact: string;
  topic: SupportTicketDTO["topic"];
  priority: SupportTicketDTO["priority"];
  initialMessage: string;
}): Promise<SupportTicketDTO> {
  assertCrmRead(params.session);
  const supabase = createSupabaseAdminClient();
  const ticketNumber = `TKT-${Date.now().toString(36).toUpperCase()}`;

  const { data: ticket, error } = await supabase
    .from("support_tickets")
    .insert({
      ticket_number: ticketNumber,
      topic: params.topic,
      customer_name: params.customerName,
      customer_contact: params.customerContact,
      status: "open",
      priority: params.priority,
      assigned_staff_id: params.session.user.id,
    })
    .select("*")
    .single();

  if (error || !ticket) {
    throw new Error(error?.message ?? "Unable to create support ticket.");
  }

  const { data: msg } = await supabase
    .from("support_messages")
    .insert({
      ticket_id: ticket.id,
      sender_role: params.session.staffRole,
      sender_id: params.session.user.id,
      body: params.initialMessage,
      is_internal_note: false,
    })
    .select("*")
    .single();

  await recordAdminAuditEvent({
    session: params.session,
    action: "support_ticket.created",
    targetType: "support_ticket",
    targetId: ticket.id,
    summary: { ticketNumber, topic: params.topic },
  }).catch(() => {});

  return {
    id: ticket.id,
    ticketNumber: ticket.ticket_number,
    userId: ticket.user_id,
    orderId: ticket.order_id,
    topic: params.topic,
    customerName: ticket.customer_name,
    customerContact: ticket.customer_contact,
    status: "open",
    priority: params.priority,
    createdAt: ticket.created_at,
    messages: msg
      ? [
          {
            id: msg.id,
            ticketId: msg.ticket_id,
            senderRole: msg.sender_role,
            body: msg.body,
            isInternalNote: msg.is_internal_note,
            createdAt: msg.created_at,
          },
        ]
      : [],
  };
}

export async function addSupportTicketMessage(params: {
  session: AuthorizedAdminSession;
  ticketId: string;
  body: string;
  isInternalNote: boolean;
  nextStatus?: SupportTicketDTO["status"];
}): Promise<SupportMessageDTO> {
  assertCrmRead(params.session);
  const supabase = createSupabaseAdminClient();

  const { data: msg, error } = await supabase
    .from("support_messages")
    .insert({
      ticket_id: params.ticketId,
      sender_role: params.session.staffRole,
      sender_id: params.session.user.id,
      body: params.body,
      is_internal_note: params.isInternalNote,
    })
    .select("*")
    .single();

  if (error || !msg) {
    throw new Error(error?.message ?? "Unable to post ticket reply.");
  }

  if (params.nextStatus) {
    await supabase
      .from("support_tickets")
      .update({ status: params.nextStatus, updated_at: new Date().toISOString() })
      .eq("id", params.ticketId);
  }

  return {
    id: msg.id,
    ticketId: msg.ticket_id,
    senderRole: msg.sender_role,
    body: msg.body,
    isInternalNote: msg.is_internal_note,
    createdAt: msg.created_at,
  };
}
