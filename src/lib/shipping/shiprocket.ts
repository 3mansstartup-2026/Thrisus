import "server-only";
import type { ShiprocketServerEnv } from "@/lib/env.server";
import { logStructuredEvent } from "@/lib/observability/logger";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  redactShiprocketDiagnostic,
  shiprocketAssignAwbResponseSchema,
  shiprocketAuthResponseSchema,
  shiprocketCreateOrderResponseSchema,
  shiprocketLabelResponseSchema,
  shiprocketPickupResponseSchema,
  shiprocketServiceabilityResponseSchema,
  shiprocketTrackAwbResponseSchema,
  type ShiprocketAdhocOrderPayload,
} from "./shiprocket-schemas";

const DEFAULT_TIMEOUT_MS = 10_000;
const TOKEN_SAFETY_BUFFER_MS = 5 * 60 * 1000;
const FALLBACK_TOKEN_TTL_MS = 230 * 60 * 60 * 1000; // Shiprocket tokens last 240h

export type ShiprocketAdapterErrorCode =
  | "SHIPROCKET_UNCONFIGURED"
  | "SHIPROCKET_AUTH_FAILED"
  | "SHIPROCKET_VALIDATION_ERROR"
  | "SHIPROCKET_RATE_LIMITED"
  | "SHIPROCKET_TIMEOUT"
  | "SHIPROCKET_UPSTREAM_5XX"
  | "SHIPROCKET_NETWORK_ERROR"
  | "SHIPROCKET_INVALID_RESPONSE"
  | "AWB_ASSIGN_FAILED";

export class ShiprocketAdapterError extends Error {
  constructor(
    public readonly code: ShiprocketAdapterErrorCode,
    message: string,
    public readonly status: number = 502,
    public readonly retryable: boolean = false,
    public readonly isUncertainTimeout: boolean = false
  ) {
    super(redactShiprocketDiagnostic(message, code));
    this.name = "ShiprocketAdapterError";
  }
}

export interface ShiprocketCreateOrderResult {
  providerOrderId: string;
  providerShipmentId: string;
  awbCode: string | null;
  courierCompanyId: number | null;
  courierName: string | null;
  providerStatusCode: number | null;
  providerStatusLabel: string | null;
}

export interface ShiprocketAssignAwbResult {
  awbCode: string;
  courierCompanyId: number | null;
  courierName: string | null;
}

export interface ShiprocketPickupResult {
  scheduled: boolean;
  pickupScheduledDate: string | null;
}

export interface ShiprocketLabelResult {
  labelUrl: string | null;
}

export interface ShiprocketTrackResult {
  trackUrl: string | null;
  providerStatusCode: number | null;
  providerStatusLabel: string | null;
  courierName: string | null;
  deliveredDate: string | null;
  latestLocation: string | null;
  latestActivity: string | null;
  latestTimestamp: string | null;
}

export interface ShiprocketCourierQuote {
  courierCompanyId: number;
  courierName: string;
  codSupported: boolean;
  rate: number | null;
}

export interface ShiprocketHttpAdapter {
  authenticate(params: {
    apiBaseUrl: string;
    email: string;
    password: string;
  }): Promise<string>;
  createAdhocOrder(params: {
    apiBaseUrl: string;
    token: string;
    payload: ShiprocketAdhocOrderPayload;
  }): Promise<ShiprocketCreateOrderResult>;
  assignAwb(params: {
    apiBaseUrl: string;
    token: string;
    providerShipmentId: string;
    courierId?: number;
  }): Promise<ShiprocketAssignAwbResult>;
  schedulePickup(params: {
    apiBaseUrl: string;
    token: string;
    providerShipmentId: string;
  }): Promise<ShiprocketPickupResult>;
  generateLabel(params: {
    apiBaseUrl: string;
    token: string;
    providerShipmentId: string;
  }): Promise<ShiprocketLabelResult>;
  trackByAwb(params: {
    apiBaseUrl: string;
    token: string;
    awb: string;
  }): Promise<ShiprocketTrackResult>;
  checkServiceability(params: {
    apiBaseUrl: string;
    token: string;
    pickupPostcode: string;
    deliveryPostcode: string;
    weightKg: number;
    cod: boolean;
  }): Promise<ShiprocketCourierQuote[]>;
}

function isTimeoutOrAbortError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.name === "TimeoutError" ||
    err.name === "AbortError" ||
    err.message.toLowerCase().includes("timed out") ||
    err.message.toLowerCase().includes("aborted")
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractJwtExpiryMs(token: string): number {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) {
      return Date.now() + FALLBACK_TOKEN_TTL_MS;
    }
    const base64 = parts[1]!.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    if (typeof payload.exp === "number" && Number.isFinite(payload.exp)) {
      const candidate = payload.exp * 1000 - TOKEN_SAFETY_BUFFER_MS;
      if (candidate > Date.now() + 60_000) {
        return candidate;
      }
    }
  } catch {
    // Ignore decode failures and use conservative default TTL
  }
  return Date.now() + FALLBACK_TOKEN_TTL_MS;
}

async function safeParseJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function extractProviderSafeMessage(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && !Array.isArray(body)) {
    const record = body as Record<string, unknown>;
    if (typeof record.message === "string" && record.message.trim()) {
      return redactShiprocketDiagnostic(record.message, fallback);
    }
    if (typeof record.error === "string" && record.error.trim()) {
      return redactShiprocketDiagnostic(record.error, fallback);
    }
  }
  return fallback;
}

async function fetchJsonChecked(params: {
  url: string;
  method: "GET" | "POST";
  token?: string;
  body?: unknown;
  idempotent: boolean;
  timeoutMs?: number;
}): Promise<unknown> {
  const maxAttempts = params.idempotent ? 3 : 1;
  let lastError: ShiprocketAdapterError | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
      };
      if (params.token) {
        headers.Authorization = `Bearer ${params.token}`;
      }
      if (params.body !== undefined) {
        headers["Content-Type"] = "application/json";
      }

      const res = await fetch(params.url, {
        method: params.method,
        headers,
        body: params.body !== undefined ? JSON.stringify(params.body) : undefined,
        signal: AbortSignal.timeout(params.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });

      const parsedBody = await safeParseJson(res);

      if (res.status === 401) {
        throw new ShiprocketAdapterError(
          "SHIPROCKET_AUTH_FAILED",
          "Shiprocket authentication rejected or token expired.",
          401,
          false,
          false
        );
      }

      if (res.status === 400 || res.status === 404 || res.status === 422) {
        throw new ShiprocketAdapterError(
          "SHIPROCKET_VALIDATION_ERROR",
          extractProviderSafeMessage(
            parsedBody,
            `Shiprocket rejected request with HTTP ${res.status}.`
          ),
          res.status,
          false,
          false
        );
      }

      if (res.status === 429) {
        const err = new ShiprocketAdapterError(
          "SHIPROCKET_RATE_LIMITED",
          "Shiprocket API rate limit reached. Retry after backoff.",
          429,
          true,
          false
        );
        if (attempt < maxAttempts) {
          lastError = err;
          await sleep(300 * attempt);
          continue;
        }
        throw err;
      }

      if (res.status >= 500) {
        const err = new ShiprocketAdapterError(
          "SHIPROCKET_UPSTREAM_5XX",
          `Shiprocket upstream error (${res.status}).`,
          502,
          true,
          !params.idempotent
        );
        if (attempt < maxAttempts) {
          lastError = err;
          await sleep(250 * 2 ** (attempt - 1));
          continue;
        }
        throw err;
      }

      if (!res.ok) {
        throw new ShiprocketAdapterError(
          "SHIPROCKET_UPSTREAM_5XX",
          extractProviderSafeMessage(
            parsedBody,
            `Unexpected Shiprocket HTTP ${res.status}.`
          ),
          502,
          false,
          !params.idempotent
        );
      }

      return parsedBody;
    } catch (err) {
      if (err instanceof ShiprocketAdapterError) {
        throw err;
      }

      const timedOut = isTimeoutOrAbortError(err);
      const adapterErr = new ShiprocketAdapterError(
        timedOut ? "SHIPROCKET_TIMEOUT" : "SHIPROCKET_NETWORK_ERROR",
        timedOut
          ? "Shiprocket API request timed out."
          : "Network error communicating with Shiprocket.",
        504,
        true,
        timedOut && !params.idempotent
      );

      logStructuredEvent({
        level: "error",
        event: timedOut
          ? "shiprocket.provider_timeout"
          : "shiprocket.provider_network_error",
        route: "/api/admin/shipments",
        provider: "shiprocket",
        status: adapterErr.status,
        safeErrorCode: adapterErr.code,
        meta: {
          method: params.method,
          attempt,
          maxAttempts,
          idempotent: params.idempotent,
        },
      });

      if (params.idempotent && attempt < maxAttempts) {
        lastError = adapterErr;
        await sleep(250 * 2 ** (attempt - 1));
        continue;
      }
      throw adapterErr;
    }
  }

  throw (
    lastError ??
    new ShiprocketAdapterError(
      "SHIPROCKET_NETWORK_ERROR",
      "Shiprocket request exhausted bounded retry budget.",
      502,
      false,
      !params.idempotent
    )
  );
}

export const defaultShiprocketHttpAdapter: ShiprocketHttpAdapter = {
  async authenticate({ apiBaseUrl, email, password }) {
    const raw = await fetchJsonChecked({
      url: `${apiBaseUrl}/auth/login`,
      method: "POST",
      body: { email, password },
      idempotent: false,
    });
    const parsed = shiprocketAuthResponseSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ShiprocketAdapterError(
        "SHIPROCKET_INVALID_RESPONSE",
        "Shiprocket auth response did not contain a valid token.",
        502
      );
    }
    return parsed.data.token;
  },

  async createAdhocOrder({ apiBaseUrl, token, payload }) {
    // Non-idempotent call: never retried automatically on timeout/5xx
    const raw = await fetchJsonChecked({
      url: `${apiBaseUrl}/orders/create/adhoc`,
      method: "POST",
      token,
      body: payload,
      idempotent: false,
    });
    const parsed = shiprocketCreateOrderResponseSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ShiprocketAdapterError(
        "SHIPROCKET_INVALID_RESPONSE",
        "Shiprocket create order response failed schema validation.",
        502
      );
    }
    const d = parsed.data;
    const parsedCourierId =
      typeof d.courier_company_id === "number"
        ? d.courier_company_id
        : typeof d.courier_company_id === "string" && /^\d+$/.test(d.courier_company_id)
          ? Number.parseInt(d.courier_company_id, 10)
          : null;

    return {
      providerOrderId: String(d.order_id),
      providerShipmentId: String(d.shipment_id),
      awbCode: d.awb_code ? d.awb_code.trim() || null : null,
      courierCompanyId: parsedCourierId,
      courierName: d.courier_name ? d.courier_name.trim() || null : null,
      providerStatusCode: d.status_code ?? 1,
      providerStatusLabel: d.status ?? "NEW",
    };
  },

  async assignAwb({ apiBaseUrl, token, providerShipmentId, courierId }) {
    const raw = await fetchJsonChecked({
      url: `${apiBaseUrl}/courier/assign/awb`,
      method: "POST",
      token,
      body: {
        shipment_id: providerShipmentId,
        ...(courierId ? { courier_id: courierId } : {}),
      },
      idempotent: true,
    });
    const parsed = shiprocketAssignAwbResponseSchema.safeParse(raw);
    const awbData = parsed.success ? parsed.data.response?.data : undefined;

    if (!parsed.success || parsed.data.awb_assign_status === 0 || !awbData?.awb_code) {
      const msg = parsed.success
        ? parsed.data.message || "Shiprocket did not assign an AWB for this shipment."
        : "Invalid response from Shiprocket assign AWB endpoint.";
      throw new ShiprocketAdapterError("AWB_ASSIGN_FAILED", msg, 502, false, false);
    }

    return {
      awbCode: awbData.awb_code.trim(),
      courierCompanyId: awbData.courier_company_id ?? null,
      courierName: awbData.courier_name ?? null,
    };
  },

  async schedulePickup({ apiBaseUrl, token, providerShipmentId }) {
    const numericId = /^\d+$/.test(providerShipmentId)
      ? Number.parseInt(providerShipmentId, 10)
      : providerShipmentId;
    const raw = await fetchJsonChecked({
      url: `${apiBaseUrl}/courier/generate/pickup`,
      method: "POST",
      token,
      body: { shipment_id: [numericId] },
      idempotent: true,
    });
    const parsed = shiprocketPickupResponseSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ShiprocketAdapterError(
        "SHIPROCKET_INVALID_RESPONSE",
        "Invalid response from Shiprocket generate pickup endpoint.",
        502
      );
    }
    return {
      scheduled: parsed.data.pickup_status === 1 || parsed.data.pickup_status === undefined,
      pickupScheduledDate: parsed.data.response?.pickup_scheduled_date ?? null,
    };
  },

  async generateLabel({ apiBaseUrl, token, providerShipmentId }) {
    const numericId = /^\d+$/.test(providerShipmentId)
      ? Number.parseInt(providerShipmentId, 10)
      : providerShipmentId;
    const raw = await fetchJsonChecked({
      url: `${apiBaseUrl}/courier/generate/label`,
      method: "POST",
      token,
      body: { shipment_id: [numericId] },
      idempotent: true,
    });
    const parsed = shiprocketLabelResponseSchema.safeParse(raw);
    if (!parsed.success) {
      return { labelUrl: null };
    }
    return {
      labelUrl: parsed.data.label_url ?? null,
    };
  },

  async trackByAwb({ apiBaseUrl, token, awb }) {
    const raw = await fetchJsonChecked({
      url: `${apiBaseUrl}/courier/track/awb/${encodeURIComponent(awb)}`,
      method: "GET",
      token,
      idempotent: true,
    });
    const parsed = shiprocketTrackAwbResponseSchema.safeParse(raw);
    if (!parsed.success || !parsed.data.tracking_data) {
      throw new ShiprocketAdapterError(
        "SHIPROCKET_INVALID_RESPONSE",
        "Invalid tracking response from Shiprocket.",
        502
      );
    }

    const td = parsed.data.tracking_data;
    const primaryTrack = td.shipment_track?.[0];
    const latestAct = td.shipment_track_activities?.[0];

    return {
      trackUrl: td.track_url ?? null,
      providerStatusCode: td.shipment_status ?? null,
      providerStatusLabel:
        primaryTrack?.current_status ?? latestAct?.["sr-status-label"] ?? null,
      courierName: primaryTrack?.courier_name ?? null,
      deliveredDate: primaryTrack?.delivered_date ?? null,
      latestLocation: latestAct?.location ?? null,
      latestActivity: latestAct?.activity ?? null,
      latestTimestamp: latestAct?.date ?? primaryTrack?.delivered_date ?? null,
    };
  },

  async checkServiceability({
    apiBaseUrl,
    token,
    pickupPostcode,
    deliveryPostcode,
    weightKg,
    cod,
  }) {
    const query = new URLSearchParams({
      pickup_postcode: pickupPostcode,
      delivery_postcode: deliveryPostcode,
      weight: String(weightKg),
      cod: cod ? "1" : "0",
    });
    const raw = await fetchJsonChecked({
      url: `${apiBaseUrl}/courier/serviceability/?${query.toString()}`,
      method: "GET",
      token,
      idempotent: true,
    });
    const parsed = shiprocketServiceabilityResponseSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ShiprocketAdapterError(
        "SHIPROCKET_INVALID_RESPONSE",
        "Invalid serviceability response from Shiprocket.",
        502
      );
    }
    const couriers = parsed.data.data?.available_courier_companies ?? [];
    return couriers.map((c) => ({
      courierCompanyId: c.courier_company_id,
      courierName: c.courier_name,
      codSupported: c.cod === 1 || c.cod === true,
      rate: c.rate ?? null,
    }));
  },
};

export async function getValidShiprocketToken(params: {
  env: ShiprocketServerEnv;
  adapter?: ShiprocketHttpAdapter;
  forceRefresh?: boolean;
}): Promise<string> {
  const adapter = params.adapter ?? defaultShiprocketHttpAdapter;
  const admin = createSupabaseAdminClient();

  if (!params.forceRefresh) {
    const { data: cached } = await admin
      .from("provider_tokens")
      .select("token_value, expires_at")
      .eq("provider", "shiprocket")
      .maybeSingle();

    if (
      cached &&
      typeof cached.token_value === "string" &&
      Date.parse(cached.expires_at) > Date.now() + 60_000
    ) {
      return cached.token_value;
    }
  } else {
    await admin.from("provider_tokens").delete().eq("provider", "shiprocket");
  }

  const freshToken = await adapter.authenticate({
    apiBaseUrl: params.env.apiBaseUrl,
    email: params.env.email,
    password: params.env.password,
  });

  const expiresAtIso = new Date(extractJwtExpiryMs(freshToken)).toISOString();
  await admin.from("provider_tokens").upsert(
    {
      provider: "shiprocket",
      token_value: freshToken,
      expires_at: expiresAtIso,
    },
    { onConflict: "provider" }
  );

  return freshToken;
}

/**
 * Runs a Shiprocket adapter operation with automatic 401 token refresh & retry
 * exactly once. Note: `401` fails before business execution so refreshing is safe.
 */
export async function executeWithShiprocketToken<T>(params: {
  env: ShiprocketServerEnv;
  adapter?: ShiprocketHttpAdapter;
  run: (token: string, adapter: ShiprocketHttpAdapter) => Promise<T>;
}): Promise<T> {
  const adapter = params.adapter ?? defaultShiprocketHttpAdapter;
  const token = await getValidShiprocketToken({ env: params.env, adapter });

  try {
    return await params.run(token, adapter);
  } catch (err) {
    if (err instanceof ShiprocketAdapterError && err.code === "SHIPROCKET_AUTH_FAILED") {
      const refreshedToken = await getValidShiprocketToken({
        env: params.env,
        adapter,
        forceRefresh: true,
      });
      return params.run(refreshedToken, adapter);
    }
    throw err;
  }
}
