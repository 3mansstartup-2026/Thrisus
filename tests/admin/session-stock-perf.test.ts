import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  ADMIN_SESSION_TTL_MS,
  ADMIN_SESSION_TTL_SECONDS,
  buildAdminActivityCookieOptions,
  classifySessionFailureReason,
  isAdminIdleExpired,
  isHttpsRequest,
  parseAdminActivityCookie,
} from "../../src/lib/admin/session-ttl";
import {
  fetchCartTotalQuantityOnce,
  shouldSkipBackgroundCartSync,
} from "../../src/lib/cart/client-sync";

const ROOT_DIR = process.cwd();

describe("Admin 120-minute session TTL, stock 42702 fix, and perf regressions", () => {
  it("enforces a 120-minute (7200s) admin idle TTL and handles clock skew safely", () => {
    expect(ADMIN_SESSION_TTL_SECONDS).toBe(7200);
    expect(ADMIN_SESSION_TTL_MS).toBe(7_200_000);

    const now = 1_800_000_000_000;
    // Missing or malformed activity cookie must not falsely expire session
    expect(isAdminIdleExpired(null, now)).toBe(false);
    expect(isAdminIdleExpired(parseAdminActivityCookie(undefined), now)).toBe(false);
    expect(isAdminIdleExpired(parseAdminActivityCookie("malformed"), now)).toBe(false);

    // 119m is still valid; >120m triggers idle expiry
    expect(isAdminIdleExpired(now - (7_200_000 - 60_000), now)).toBe(false);
    expect(isAdminIdleExpired(now - (7_200_000 + 1_000), now)).toBe(true);
    // Future timestamp (clock skew) must not trigger false idle expiry
    expect(isAdminIdleExpired(now + 60_000, now)).toBe(false);

    expect(parseAdminActivityCookie(String(now))).toBe(now);
  });

  it("sets secure: false on HTTP localhost and secure: true on HTTPS", () => {
    const httpHeaders = new Headers({ origin: "http://localhost:3000" });
    expect(isHttpsRequest(httpHeaders, "http:")).toBe(false);
    expect(buildAdminActivityCookieOptions(false)).toEqual({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: false,
      maxAge: 7200,
    });

    const httpsHeaders = new Headers({ "x-forwarded-proto": "https" });
    expect(isHttpsRequest(httpsHeaders, "http:")).toBe(true);
    expect(buildAdminActivityCookieOptions(true).secure).toBe(true);
  });

  it("classifies session failure reasons safely without leaking secrets", () => {
    expect(
      classifySessionFailureReason({
        hasAuthCookie: true,
        idleExpired: true,
      })
    ).toBe("idle_timeout");

    const realExpSec = Math.floor(Date.UTC(2026, 11, 24) / 1000);
    const skewedNowMs = Date.UTC(2027, 0, 20);
    expect(
      classifySessionFailureReason({
        hasAuthCookie: true,
        jwtExpSec: realExpSec,
        nowMs: skewedNowMs,
      })
    ).toBe("clock_skew");

    expect(
      classifySessionFailureReason({
        hasAuthCookie: true,
        errorMessage: "Invalid Refresh Token: Refresh Token Not Found",
      })
    ).toBe("missing_refresh_token");
  });

  it("deduplicates concurrent GET /api/cart calls and skips /auth/* routes", async () => {
    expect(shouldSkipBackgroundCartSync("/auth/sign-in")).toBe(true);
    expect(shouldSkipBackgroundCartSync("/auth/sign-up")).toBe(true);
    expect(shouldSkipBackgroundCartSync("/collections")).toBe(false);

    const mockFetch = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 15));
      return new Response(
        JSON.stringify({ ok: true, cart: { totalQuantity: 3 } }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as unknown as typeof fetch;

    const [a, b] = await Promise.all([
      fetchCartTotalQuantityOnce(mockFetch),
      fetchCartTotalQuantityOnce(mockFetch),
    ]);
    expect(a).toBe(3);
    expect(b).toBe(3);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("fixes adjust_variant_stock 42702 ambiguity and preserves RBAC/grants", () => {
    const sqlPath = path.join(
      ROOT_DIR,
      "supabase",
      "migrations",
      "20270106000009_fix_adjust_variant_stock_42702.sql"
    );
    const sql = fs.readFileSync(sqlPath, "utf8");
    expect(sql).toMatch(/ON CONFLICT ON CONSTRAINT product_inventory_pkey DO NOTHING/i);
    expect(sql).not.toMatch(/ON CONFLICT \(variant_id\)/i);
    expect(sql).toMatch(
      /REVOKE ALL ON FUNCTION public\.adjust_variant_stock\(uuid, integer, text, text, text\) FROM PUBLIC, anon;/i
    );
    expect(sql).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.adjust_variant_stock\(uuid, integer, text, text, text\) TO authenticated;/i
    );
  });

  it("skips proxy getUser() on /api/* and excludes manifest.webmanifest from matcher", () => {
    const mwPath = path.join(ROOT_DIR, "src", "middleware.ts");
    const mw = fs.readFileSync(mwPath, "utf8");
    expect(mw).toMatch(/manifest\\\\\.webmanifest/);
    expect(mw).toMatch(/if \(isApiPath\(pathname\)\)/);
  });
});
