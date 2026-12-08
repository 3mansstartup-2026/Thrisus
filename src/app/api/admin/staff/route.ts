import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";
import { staffProvisionSchema } from "@/lib/admin/schemas";
import {
  listStaffMembersForOwner,
  provisionOrUpdateStaffMember,
  StaffProvisioningError,
} from "@/lib/admin/staff-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApiAccess("manage_staff");
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const members = await listStaffMembersForOwner(auth.session);
    return NextResponse.json(
      { ok: true, members },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    if (err instanceof StaffProvisioningError && err.code === "FORBIDDEN") {
      return NextResponse.json(
        { ok: false, error: { code: "FORBIDDEN", message: err.message } },
        { status: 403, headers: ADMIN_RESPONSE_HEADERS }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "STAFF_UNAVAILABLE",
          message: "Unable to load staff memberships.",
        },
      },
      { status: 503, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAccess("manage_staff");
  if (!auth.ok) {
    return auth.response;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: { code: "INVALID_BODY", message: "Invalid JSON payload." },
      },
      { status: 400, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  try {
    const input = staffProvisionSchema.parse(body);
    const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
    const member = await provisionOrUpdateStaffMember(
      auth.session,
      input,
      requestId
    );
    return NextResponse.json(
      { ok: true, member },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "INVALID_INPUT",
            message: err.issues[0]?.message ?? "Invalid staff provisioning request.",
          },
        },
        { status: 400, headers: ADMIN_RESPONSE_HEADERS }
      );
    }
    if (err instanceof StaffProvisioningError) {
      const status =
        err.code === "FORBIDDEN"
          ? 403
          : err.code === "USER_NOT_FOUND"
          ? 404
          : err.code === "SELF_LOCKOUT"
          ? 409
          : 503;
      return NextResponse.json(
        { ok: false, error: { code: err.code, message: err.message } },
        { status, headers: ADMIN_RESPONSE_HEADERS }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "STAFF_ERROR",
          message: "Unable to update staff membership.",
        },
      },
      { status: 500, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}
