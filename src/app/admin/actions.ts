"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { requireAdminApiAccess } from "@/lib/admin/guards";
import { staffProvisionSchema } from "@/lib/admin/schemas";
import {
  provisionOrUpdateStaffMember,
  StaffProvisioningError,
} from "@/lib/admin/staff-service";

export interface AdminActionState {
  ok: boolean;
  error: string | null;
  message?: string | null;
}

export async function provisionStaffAction(
  _prevState: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const auth = await requireAdminApiAccess("manage_staff");
  if (!auth.ok) {
    return {
      ok: false,
      error: "Owner permission is required to modify staff roles.",
    };
  }

  const parsed = staffProvisionSchema.safeParse({
    identifier: formData.get("identifier"),
    role: formData.get("role"),
    active: formData.get("active") === "on",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Enter valid staff assignment details.",
    };
  }

  try {
    await provisionOrUpdateStaffMember(auth.session, parsed.data);
    revalidatePath("/admin/staff");
    revalidatePath("/admin/audit");
    return {
      ok: true,
      error: null,
      message: "Staff membership updated and audited.",
    };
  } catch (err) {
    if (err instanceof ZodError) {
      return {
        ok: false,
        error: err.issues[0]?.message ?? "Invalid input.",
      };
    }
    if (err instanceof StaffProvisioningError) {
      return { ok: false, error: err.message };
    }
    return {
      ok: false,
      error: "Unable to update staff membership right now.",
    };
  }
}
