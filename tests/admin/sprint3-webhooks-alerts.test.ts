import { afterEach, describe, expect, it, vi } from "vitest";
import { hasAdminPermission, STAFF_ROLES } from "../../src/lib/admin/permissions";
import {
  buildOrderAlertMessage,
  buildWhatsAppOrderUrl,
  normalizeIndianPhone,
} from "../../src/lib/notifications/order-alert-formatters";

vi.mock("server-only", () => ({}));

describe("webhook replay manage_staff RBAC enforcement", () => {
  it("allows only owner to replay webhooks and denies all other staff roles", () => {
    expect(hasAdminPermission("owner", "manage_staff")).toBe(true);
    for (const role of STAFF_ROLES) {
      if (role !== "owner") {
        expect(hasAdminPermission(role, "manage_staff")).toBe(false);
      }
    }
  });
});

describe("order SMS & WhatsApp alert formatters + TextBee fallback", () => {
  const originalKey = process.env.TEXTBEE_API_KEY;
  const originalDevice = process.env.TEXTBEE_DEVICE_ID;

  afterEach(() => {
    if (originalKey === undefined) delete process.env.TEXTBEE_API_KEY;
    else process.env.TEXTBEE_API_KEY = originalKey;

    if (originalDevice === undefined) delete process.env.TEXTBEE_DEVICE_ID;
    else process.env.TEXTBEE_DEVICE_ID = originalDevice;
  });

  it("normalizes 10-digit and +91 Indian phone numbers cleanly", () => {
    expect(normalizeIndianPhone("9876543210")).toBe("+919876543210");
    expect(normalizeIndianPhone("+91 98765-43210")).toBe("+919876543210");
    expect(normalizeIndianPhone("123")).toBeNull();
  });

  it("formats dispatched SMS and WhatsApp URL with Order # and AWB", () => {
    const msg = buildOrderAlertMessage({
      event: "dispatched",
      orderNumber: "TH-2026-8841",
      customerName: "Ananya",
      awbNumber: "SR99887766",
      courierName: "Delhivery",
      trackingUrl: "https://shiprocket.co/tracking/SR99887766",
    });

    expect(msg).toContain("Namaste Ananya");
    expect(msg).toContain("THRISHU’S ORNAMENTS");
    expect(msg).toContain("#TH-2026-8841");
    expect(msg).toContain("AWB: SR99887766");
    expect(msg).toContain("Delhivery");

    const wa = buildWhatsAppOrderUrl({
      phone: "+91 98765 43210",
      event: "dispatched",
      orderNumber: "TH-2026-8841",
      customerName: "Ananya",
      awbNumber: "SR99887766",
      courierName: "Delhivery",
    });

    expect(wa).toMatch(/^https:\/\/wa\.me\/919876543210\?text=/);
    expect(decodeURIComponent(wa!)).toContain("#TH-2026-8841");
    expect(decodeURIComponent(wa!)).toContain("SR99887766");
  });

  it("falls back gracefully with skipped_unconfigured when TEXTBEE_API_KEY is unset", async () => {
    delete process.env.TEXTBEE_API_KEY;
    delete process.env.TEXTBEE_DEVICE_ID;

    const { sendOrderLifecycleAlert } = await import(
      "../../src/lib/notifications/order-alerts"
    );

    const res = await sendOrderLifecycleAlert({
      event: "confirmed",
      orderNumber: "TH-2026-8841",
      phone: "9876543210",
      customerName: "Ananya",
    });

    expect(res.ok).toBe(true);
    expect(res.status).toBe("skipped_unconfigured");
    expect(res.message).toContain("#TH-2026-8841");
  });
});
