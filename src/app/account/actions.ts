"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { getCurrentSessionContext } from "@/lib/auth/session";
import {
  addressIdSchema,
  addressInputSchema,
  wishlistProductSchema,
} from "@/lib/customer/schemas";
import {
  createCustomerAddress,
  CustomerServiceError,
  deleteCustomerAddress,
  removeProductFromWishlist,
  setDefaultCustomerAddress,
  updateCustomerAddress,
} from "@/lib/customer/service";

export interface AccountActionResult {
  ok: boolean;
  error: string | null;
  message?: string | null;
  sessionExpired?: boolean;
}

export async function saveAddressAction(
  _prevState: AccountActionResult,
  formData: FormData
): Promise<AccountActionResult> {
  const session = await getCurrentSessionContext();
  if (!session) {
    return {
      ok: false,
      error: "Your session has expired. Sign in again to save this address.",
      sessionExpired: true,
    };
  }

  const rawAddressId = formData.get("addressId");
  const addressId =
    typeof rawAddressId === "string" && rawAddressId.trim().length > 0
      ? rawAddressId.trim()
      : null;

  const parsedInput = addressInputSchema.safeParse({
    recipientName: formData.get("recipientName"),
    phone: formData.get("phone"),
    line1: formData.get("line1"),
    line2: formData.get("line2") ?? "",
    city: formData.get("city"),
    state: formData.get("state"),
    postalCode: formData.get("postalCode"),
    isDefault: formData.get("isDefault") === "on",
  });

  if (!parsedInput.success) {
    return {
      ok: false,
      error:
        parsedInput.error.issues[0]?.message ??
        "Enter valid delivery address details.",
    };
  }

  try {
    if (addressId) {
      await updateCustomerAddress(session.user.id, addressId, parsedInput.data);
      revalidatePath("/account/addresses");
      revalidatePath("/account");
      return { ok: true, error: null, message: "Address updated." };
    }

    await createCustomerAddress(session.user.id, parsedInput.data);
    revalidatePath("/account/addresses");
    revalidatePath("/account");
    return { ok: true, error: null, message: "Address saved." };
  } catch (err) {
    if (err instanceof ZodError) {
      return {
        ok: false,
        error: err.issues[0]?.message ?? "Invalid address request.",
      };
    }
    if (err instanceof CustomerServiceError && err.code === "NOT_FOUND") {
      return { ok: false, error: "Address not found." };
    }
    return { ok: false, error: "Unable to save address right now." };
  }
}

export async function deleteAddressAction(
  rawAddressId: string
): Promise<AccountActionResult> {
  const session = await getCurrentSessionContext();
  if (!session) {
    return {
      ok: false,
      error: "Your session has expired. Sign in again to delete this address.",
      sessionExpired: true,
    };
  }

  const parsedId = addressIdSchema.safeParse(rawAddressId);
  if (!parsedId.success) {
    return { ok: false, error: "Invalid address identifier." };
  }

  try {
    await deleteCustomerAddress(session.user.id, parsedId.data);
    revalidatePath("/account/addresses");
    revalidatePath("/account");
    return { ok: true, error: null, message: "Address deleted." };
  } catch (err) {
    if (err instanceof CustomerServiceError && err.code === "NOT_FOUND") {
      return { ok: false, error: "Address not found." };
    }
    return { ok: false, error: "Unable to remove address right now." };
  }
}

export async function setDefaultAddressAction(
  rawAddressId: string
): Promise<AccountActionResult> {
  const session = await getCurrentSessionContext();
  if (!session) {
    return {
      ok: false,
      error: "Your session has expired. Sign in again to update your default address.",
      sessionExpired: true,
    };
  }

  const parsedId = addressIdSchema.safeParse(rawAddressId);
  if (!parsedId.success) {
    return { ok: false, error: "Invalid address identifier." };
  }

  try {
    await setDefaultCustomerAddress(session.user.id, parsedId.data);
    revalidatePath("/account/addresses");
    return { ok: true, error: null, message: "Default address updated." };
  } catch (err) {
    if (err instanceof CustomerServiceError && err.code === "NOT_FOUND") {
      return { ok: false, error: "Address not found." };
    }
    return { ok: false, error: "Unable to set default address right now." };
  }
}

export async function removeWishlistItemAction(
  rawProductId: string
): Promise<AccountActionResult> {
  const session = await getCurrentSessionContext();
  if (!session) {
    return {
      ok: false,
      error: "Your session has expired. Sign in again to update your wishlist.",
      sessionExpired: true,
    };
  }

  const parsed = wishlistProductSchema.safeParse({ productId: rawProductId });
  if (!parsed.success) {
    return { ok: false, error: "Invalid product identifier." };
  }

  try {
    await removeProductFromWishlist(session.user.id, parsed.data.productId);
    revalidatePath("/wishlist");
    revalidatePath("/account");
    return { ok: true, error: null, message: "Removed from wishlist." };
  } catch {
    return { ok: false, error: "Unable to update wishlist right now." };
  }
}
