import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getAllowedPermissions,
  hasAdminPermission,
} from "../../src/lib/admin/permissions.ts";
import { redactAuditSummary } from "../../src/lib/admin/redaction.ts";
import {
  auditQuerySchema,
  staffProvisionSchema,
} from "../../src/lib/admin/schemas.ts";

describe("@admin and @security staff permission matrix, audit redaction, and provisioning schemas", () => {
  it("enforces Plan §6A role permissions without elevating lower roles or customers @admin @security", () => {
    // Non-staff / customer gets zero admin permissions
    assert.equal(hasAdminPermission(null, "admin_access"), false);
    assert.equal(getAllowedPermissions(null).length, 0);

    // Owner has full operational capabilities including manage_staff and audit_read_all
    assert.equal(hasAdminPermission("owner", "manage_staff"), true);
    assert.equal(hasAdminPermission("owner", "audit_read_all"), true);
    assert.equal(hasAdminPermission("owner", "orders_refund_cancel"), true);

    // Lower roles cannot invoke owner operations
    for (const lowerRole of ["catalog_manager", "fulfillment", "support"]) {
      assert.equal(hasAdminPermission(lowerRole, "admin_access"), true);
      assert.equal(hasAdminPermission(lowerRole, "manage_staff"), false);
      assert.equal(hasAdminPermission(lowerRole, "audit_read_all"), false);
      assert.equal(hasAdminPermission(lowerRole, "audit_read_own"), true);
      assert.equal(hasAdminPermission(lowerRole, "orders_refund_cancel"), false);
    }

    // Fine-grained role matrix checks
    assert.equal(hasAdminPermission("catalog_manager", "catalog_write"), true);
    assert.equal(hasAdminPermission("catalog_manager", "orders_fulfill"), false);

    assert.equal(hasAdminPermission("fulfillment", "orders_fulfill"), true);
    assert.equal(hasAdminPermission("fulfillment", "catalog_write"), false);

    assert.equal(hasAdminPermission("support", "catalog_write"), false);
    assert.equal(hasAdminPermission("support", "inventory_adjust"), false);
    assert.equal(hasAdminPermission("support", "orders_fulfill"), false);
  });

  it("redacts customer PII and secrets from audit summaries @security", () => {
    const redacted = redactAuditSummary({
      assignedRole: "support",
      customerEmail: "shopper@example.com",
      phone: "+919876543210",
      shippingAddress: "10 Palace Road, Jaipur",
      razorpaySecret: "rzp_live_secret_value",
      note: "Contacted user@example.org on +91 98765 43210 regarding order",
    });

    assert.equal(redacted.assignedRole, "support");
    assert.equal(redacted.customerEmail, "[REDACTED]");
    assert.equal(redacted.phone, "[REDACTED]");
    assert.equal(redacted.shippingAddress, "[REDACTED]");
    assert.equal(redacted.razorpaySecret, "[REDACTED]");
    assert.equal(
      String(redacted.note).includes("user@example.org"),
      false
    );
    assert.equal(
      String(redacted.note).includes("98765"),
      false
    );
  });

  it("validates staff provisioning and audit query inputs strictly @admin @security", () => {
    const valid = staffProvisionSchema.safeParse({
      identifier: "support@thrisus.test",
      role: "support",
      active: true,
    });
    assert.equal(valid.success, true);

    const invalidRole = staffProvisionSchema.safeParse({
      identifier: "support@thrisus.test",
      role: "superadmin",
    });
    assert.equal(invalidRole.success, false);

    const extraField = staffProvisionSchema.safeParse({
      identifier: "support@thrisus.test",
      role: "support",
      bypass: true,
    });
    assert.equal(extraField.success, false);

    assert.equal(auditQuerySchema.safeParse({ limit: "25" }).success, true);
    assert.equal(auditQuerySchema.safeParse({ limit: "500" }).success, false);
  });
});
