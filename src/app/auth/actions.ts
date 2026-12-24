"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_ACTIVITY_COOKIE_NAME,
  buildAdminActivityCookieOptions,
  isHttpsRequest,
} from "@/lib/admin/session-ttl";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import {
  profileUpdateSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/auth/schemas";
import {
  getCurrentSessionContext,
} from "@/lib/auth/session";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AuthActionState {
  error: string | null;
  message?: string | null;
}

export async function signInAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!hasPublicSupabaseEnv()) {
    return { error: "Authentication service is not configured in this environment." };
  }

  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Enter valid sign-in credentials.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: "Invalid email or password." };
  }

  try {
    const [cookieStore, headerStore] = await Promise.all([
      cookies(),
      headers(),
    ]);
    cookieStore.set(
      ADMIN_ACTIVITY_COOKIE_NAME,
      String(Date.now()),
      buildAdminActivityCookieOptions(isHttpsRequest(headerStore))
    );
  } catch {
    // Ignore outside mutable cookie context
  }

  const destination = sanitizeRedirectPath(parsed.data.next, "/account");
  revalidatePath("/", "layout");
  redirect(destination);
}

export async function signUpAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!hasPublicSupabaseEnv()) {
    return { error: "Authentication service is not configured in this environment." };
  }

  const parsed = signUpSchema.safeParse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Enter valid sign-up details.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      // Only non-privileged display_name is passed; staff roles are never set via metadata.
      data: {
        display_name: parsed.data.displayName,
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (data.session) {
    const destination = sanitizeRedirectPath(parsed.data.next, "/account");
    revalidatePath("/", "layout");
    redirect(destination);
  }

  return {
    error: null,
    message: "Account created. Check your email to confirm your address before signing in.",
  };
}

export async function signOutAction(): Promise<void> {
  if (hasPublicSupabaseEnv()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/auth/sign-in");
}

export async function updateProfileAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const session = await getCurrentSessionContext();
  if (!session) {
    return {
      error: "Your session has expired. Please sign in again to save profile changes.",
    };
  }

  const parsed = profileUpdateSchema.safeParse({
    displayName: formData.get("displayName"),
    phone: formData.get("phone") ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Enter valid profile details.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.displayName,
      phone: parsed.data.phone,
    })
    .eq("id", session.user.id);

  if (error) {
    return { error: "Unable to update profile right now." };
  }

  revalidatePath("/account");
  return { error: null, message: "Profile updated." };
}
