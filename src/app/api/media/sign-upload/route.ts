import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";
import {
  createSignedCloudinaryUpload,
  MediaSignerUnconfiguredError,
} from "@/lib/media/cloudinary";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAccess("catalog_write");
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
    const signed = await createSignedCloudinaryUpload(body);
    return NextResponse.json(
      { ok: true, upload: signed },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "INVALID_UPLOAD_REQUEST",
            message: err.issues[0]?.message ?? "Invalid upload metadata.",
          },
        },
        { status: 400, headers: ADMIN_RESPONSE_HEADERS }
      );
    }

    if (err instanceof MediaSignerUnconfiguredError) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "MEDIA_SIGNER_UNCONFIGURED",
            message: err.message,
          },
        },
        { status: 503, headers: ADMIN_RESPONSE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "MEDIA_SIGNER_ERROR",
          message: "Unable to sign upload request.",
        },
      },
      { status: 500, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}
