import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatAuthOtpError,
  isSmsHookFailureMessage,
} from "../../src/lib/auth/otp-errors.ts";
import {
  isStaffRoleAuthorized,
  resolveActiveStaffRole,
} from "../../src/lib/auth/rbac.ts";
import { sanitizeRedirectPath } from "../../src/lib/auth/redirects.ts";
import {
  profileUpdateSchema,
  signInSchema,
  signUpSchema,
} from "../../src/lib/auth/schemas.ts";

describe("@auth redirect sanitization, validation schemas, and RBAC helpers", () => {
  it("allows internal relative redirect paths and blocks external/protocol-relative redirects @auth", () => {
    assert.equal(sanitizeRedirectPath("/account"), "/account");
    assert.equal(sanitizeRedirectPath("/admin/orders?page=2"), "/admin/orders?page=2");
    assert.equal(sanitizeRedirectPath("//evil.example/phish"), "/account");
    assert.equal(sanitizeRedirectPath("https://evil.example/phish"), "/account");
    assert.equal(sanitizeRedirectPath("/\\evil.example"), "/account");
    assert.equal(sanitizeRedirectPath(""), "/account");
    assert.equal(sanitizeRedirectPath(undefined), "/account");
  });

  it("validates sign-in, sign-up, and profile schemas and strips unexpected role fields @auth", () => {
    const validSignIn = signInSchema.safeParse({
      email: "customer-a@thrisus.test",
      password: "Password#123",
      next: "/account",
    });
    assert.equal(validSignIn.success, true);

    const shortPw = signInSchema.safeParse({
      email: "customer-a@thrisus.test",
      password: "short",
    });
    assert.equal(shortPw.success, false);

    const signUpWithInjectedRole = signUpSchema.safeParse({
      displayName: "Customer A",
      email: "customer-a@thrisus.test",
      password: "Password#123",
      role: "owner",
    });
    assert.equal(signUpWithInjectedRole.success, true);
    assert.equal("role" in signUpWithInjectedRole.data, false);

    const validProfile = profileUpdateSchema.safeParse({
      displayName: "Customer A",
      phone: "+919000000001",
    });
    assert.equal(validProfile.success, true);

    const badPhone = profileUpdateSchema.safeParse({
      displayName: "Customer A",
      phone: "not-a-phone",
    });
    assert.equal(badPhone.success, false);
  });

  it("enforces fail-closed staff role checks from staff_members records @auth", () => {
    assert.equal(resolveActiveStaffRole(null), null);
    assert.equal(resolveActiveStaffRole({ role: "owner", active: false }), null);
    assert.equal(resolveActiveStaffRole({ role: "owner", active: true }), "owner");

    assert.equal(
      isStaffRoleAuthorized({ role: "catalog_manager", active: true }, [
        "owner",
        "catalog_manager",
      ]),
      true
    );
    assert.equal(
      isStaffRoleAuthorized({ role: "fulfillment", active: true }, [
        "owner",
        "catalog_manager",
      ]),
      false
    );
    assert.equal(
      isStaffRoleAuthorized({ role: "owner", active: false }, ["owner"]),
      false
    );
  });

  it("maps SMS hook 502 failures to actionable Email OTP guidance @auth", () => {
    assert.equal(
      isSmsHookFailureMessage("Unexpected status code returned from hook: 502"),
      true
    );
    assert.equal(isSmsHookFailureMessage("Invalid login credentials"), false);
    assert.match(
      formatAuthOtpError(
        "Unexpected status code returned from hook: 502",
        "Fallback"
      ),
      /Email OTP/i
    );
    assert.equal(
      formatAuthOtpError("User already registered", "Fallback"),
      "User already registered"
    );
  });
});
