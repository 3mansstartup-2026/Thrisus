import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ADMIN_RESPONSE_HEADERS } from "@/lib/admin/guards";
import { logStructuredEvent } from "./logger";
import { MonitoringServiceError } from "./service";

export function handleMonitoringApiError(err: unknown): NextResponse {
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: err.issues[0]?.message ?? "Invalid monitoring request payload.",
        },
      },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  if (err instanceof MonitoringServiceError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
        },
      },
      { status: err.status, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  logStructuredEvent({
    level: "error",
    event: "monitoring.unhandled_error",
    route: "/api/admin/monitoring",
    provider: "internal",
    status: 500,
    safeErrorCode: "MONITORING_UNAVAILABLE",
  });

  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "MONITORING_UNAVAILABLE",
        message: "Unable to load operational monitoring snapshot right now.",
      },
    },
    { status: 500, headers: ADMIN_RESPONSE_HEADERS }
  );
}
