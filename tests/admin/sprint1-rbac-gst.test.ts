import { describe, expect, it } from "vitest";
import { canRoleAccessAdminOrders } from "../../src/lib/admin/order-operations-schemas";
import { hasAdminPermission, ROLE_LABELS } from "../../src/lib/admin/permissions";
import {
  computeHsn7117GstSplit,
  HSN_IMITATION_JEWELLERY,
  isHighValueCodOrder,
} from "../../src/lib/orders/gst-invoice";

describe("digital_marketing RBAC role permissions", () => {
  it("allows catalog, promotions, reviews, and own audit access", () => {
    expect(ROLE_LABELS.digital_marketing).toBe("Digital Marketing");
    expect(hasAdminPermission("digital_marketing", "admin_access")).toBe(true);
    expect(hasAdminPermission("digital_marketing", "catalog_read")).toBe(true);
    expect(hasAdminPermission("digital_marketing", "catalog_write")).toBe(true);
    expect(hasAdminPermission("digital_marketing", "promotions_write")).toBe(true);
    expect(hasAdminPermission("digital_marketing", "reviews_moderate")).toBe(true);
    expect(hasAdminPermission("digital_marketing", "audit_read_own")).toBe(true);
  });

  it("denies orders, fulfilment, refunds, inventory adjustments, and staff management", () => {
    expect(hasAdminPermission("digital_marketing", "orders_read")).toBe(false);
    expect(hasAdminPermission("digital_marketing", "orders_fulfill")).toBe(false);
    expect(hasAdminPermission("digital_marketing", "orders_refund_cancel")).toBe(false);
    expect(hasAdminPermission("digital_marketing", "manage_staff")).toBe(false);
    expect(hasAdminPermission("digital_marketing", "inventory_adjust")).toBe(false);
    expect(hasAdminPermission("digital_marketing", "audit_read_all")).toBe(false);
    expect(canRoleAccessAdminOrders("digital_marketing")).toBe(false);
  });
});

describe("HSN 7117 GST invoice split and COD risk gate", () => {
  it("splits 3% GST into CGST (1.5%) + SGST (1.5%) for Tamil Nadu intra-state orders", () => {
    const split = computeHsn7117GstSplit({
      totalPaise: 103000,
      shippingState: "Tamil Nadu",
    });

    expect(split.hsnCode).toBe(HSN_IMITATION_JEWELLERY);
    expect(split.taxMode).toBe("intra_state");
    expect(split.taxableValuePaise).toBe(100000);
    expect(split.cgstPaise).toBe(1500);
    expect(split.sgstPaise).toBe(1500);
    expect(split.igstPaise).toBe(0);
    expect(split.totalGstPaise).toBe(3000);
    expect(split.taxableValuePaise + split.cgstPaise + split.sgstPaise).toBe(103000);
  });

  it("applies IGST (3%) with zero CGST/SGST for inter-state orders", () => {
    const split = computeHsn7117GstSplit({
      totalPaise: 206000,
      shippingState: "Karnataka",
    });

    expect(split.taxMode).toBe("inter_state");
    expect(split.taxableValuePaise).toBe(200000);
    expect(split.cgstPaise).toBe(0);
    expect(split.sgstPaise).toBe(0);
    expect(split.igstPaise).toBe(6000);
    expect(split.totalGstPaise).toBe(6000);
    expect(split.taxableValuePaise + split.igstPaise).toBe(206000);
  });

  it("flags unpaid COD orders strictly above ₹2,999 (299900 paise)", () => {
    expect(
      isHighValueCodOrder({
        paymentMethod: "cod",
        paymentStatus: "unpaid",
        totalPaise: 299900,
      })
    ).toBe(false);

    expect(
      isHighValueCodOrder({
        paymentMethod: "cod",
        paymentStatus: "unpaid",
        totalPaise: 300000,
      })
    ).toBe(true);

    expect(
      isHighValueCodOrder({
        paymentMethod: "prepaid",
        paymentStatus: "captured",
        totalPaise: 599900,
      })
    ).toBe(false);
  });
});
