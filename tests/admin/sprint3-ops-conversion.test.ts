import { describe, expect, it } from "vitest";
import { hasAdminPermission, STAFF_ROLES } from "../../src/lib/admin/permissions";
import {
  computeVelvetBoxProgress,
  VELVET_BOX_THRESHOLD_PAISE,
} from "../../src/lib/checkout/velvet-box";
import {
  buildOrderAlertMessage,
  buildWhatsAppOrderUrl,
  normalizeIndianPhone,
} from "../../src/lib/notifications/order-alert-formatters";

describe("Sprint 3 webhook replay RBAC, SMS/WhatsApp alerts & Velvet Box math", () => {
  it("restricts manage_staff (webhook replay) strictly to owner", () => {
    expect(hasAdminPermission("owner", "manage_staff")).toBe(true);
    for (const role of STAFF_ROLES) {
      if (role !== "owner") {
        expect(hasAdminPermission(role, "manage_staff")).toBe(false);
      }
    }
  });

  it("sanitizes Indian phone numbers and builds WhatsApp & SMS messages", () => {
    expect(normalizeIndianPhone("9840011223")).toBe("+919840011223");
    expect(normalizeIndianPhone("+91 98400-11223")).toBe("+919840011223");

    const sms = buildOrderAlertMessage({
      event: "out_for_delivery",
      orderNumber: "TH-DEMO-1003",
      customerName: "Meera",
      awbNumber: "SR98234120IN",
    });
    expect(sms).toContain("#TH-DEMO-1003");
    expect(sms).toContain("SR98234120IN");

    const waUrl = buildWhatsAppOrderUrl({
      phone: "9840011223",
      event: "dispatched",
      orderNumber: "TH-DEMO-1003",
      awbNumber: "SR98234120IN",
      courierName: "Shiprocket Express",
    });
    expect(waUrl).toMatch(/^https:\/\/wa\.me\/919840011223\?text=/);
  });

  it("computes Complimentary Royal Velvet Jewellery Box progress in integer paise", () => {
    expect(VELVET_BOX_THRESHOLD_PAISE).toBe(249900);

    const partial = computeVelvetBoxProgress(149900);
    expect(partial.unlocked).toBe(false);
    expect(partial.remainingPaise).toBe(100000);
    expect(partial.percent).toBe(60);

    const unlocked = computeVelvetBoxProgress(279900);
    expect(unlocked.unlocked).toBe(true);
    expect(unlocked.remainingPaise).toBe(0);
    expect(unlocked.percent).toBe(100);
  });
});
