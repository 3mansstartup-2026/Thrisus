/**
 * Formats redacted admin audit event payloads into clear human-readable summaries
 * while callers retain raw structured JSON inside an expandable disclosure.
 */
export function formatAuditEventSummary(
  action: string,
  summary: Record<string, unknown> | null | undefined
): string {
  const s = summary && typeof summary === "object" ? summary : {};
  const str = (key: string): string | null => {
    const val = s[key];
    return typeof val === "string" && val.trim().length > 0 ? val.trim() : null;
  };
  const num = (key: string): number | null => {
    const val = s[key];
    return typeof val === "number" && Number.isFinite(val) ? val : null;
  };

  if (action.startsWith("product.status_")) {
    const sku = str("sku");
    const prev = str("previousStatus");
    const next = str("nextStatus") ?? action.replace("product.status_", "");
    const prefix = sku ? `SKU ${sku}: ` : "";
    if (prev && prev === next) {
      return `${prefix}status unchanged (${next})`;
    }
    if (prev) {
      return `${prefix}status changed from ${prev} to ${next}`;
    }
    return `${prefix}status set to ${next}`;
  }

  if (action === "inventory.adjusted") {
    const delta = num("deltaQuantity");
    const onHand = num("stockQuantity");
    const reserved = num("reservedQuantity");
    const parts: string[] = [];
    if (delta !== null) {
      parts.push(`Stock adjusted by ${delta > 0 ? `+${delta}` : String(delta)}`);
    } else {
      parts.push("Stock adjusted");
    }
    if (onHand !== null) parts.push(`on hand: ${onHand}`);
    if (reserved !== null) parts.push(`reserved: ${reserved}`);
    return parts.join(" • ");
  }

  if (action.startsWith("product.")) {
    const sku = str("sku");
    const status = str("status");
    if (sku && status) return `SKU ${sku} • status: ${status}`;
    if (sku) return `SKU ${sku}`;
  }

  if (action.startsWith("promotion.")) {
    const code = str("code");
    const active = typeof s.active === "boolean" ? (s.active ? "active" : "inactive") : null;
    const parts = [code ? `Code ${code}` : null, active ? `state: ${active}` : null].filter(
      Boolean
    );
    if (parts.length > 0) return parts.join(" • ");
  }

  if (action.startsWith("staff.")) {
    const role = str("role") ?? str("nextRole");
    const active = typeof s.active === "boolean" ? (s.active ? "active" : "disabled") : null;
    const parts = [role ? `Role: ${role}` : null, active ? `status: ${active}` : null].filter(
      Boolean
    );
    if (parts.length > 0) return parts.join(" • ");
  }

  const entries = Object.entries(s).filter(
    ([, val]) => val !== null && val !== undefined && val !== ""
  );
  if (entries.length === 0) {
    return "No additional event details recorded.";
  }

  return entries
    .map(([key, val]) => {
      const label = key
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/_/g, " ")
        .replace(/^./, (c) => c.toUpperCase());
      const formattedVal =
        typeof val === "object" ? JSON.stringify(val) : String(val);
      return `${label}: ${formattedVal}`;
    })
    .join(" • ");
}
