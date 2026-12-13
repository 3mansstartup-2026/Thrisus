import { redirect } from "next/navigation";
import { RoyalAuthShell } from "@/components/auth/RoyalAuthShell";
import { SignInForm } from "@/components/auth/SignInForm";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import { getCurrentSessionContext } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : undefined;
  const nextPath = sanitizeRedirectPath(rawNext, "/account");
  const errorParam = typeof params.error === "string" ? params.error : null;
  const reasonParam = typeof params.reason === "string" ? params.reason : null;

  const session = await getCurrentSessionContext();
  if (session) {
    redirect(nextPath);
  }

  return (
    <StorefrontShell>
      <RoyalAuthShell
        eyebrow="ROYAL MEMBER ACCESS"
        headingId="signin-heading"
        heading="Welcome Back to Thrisus"
        badge="Customer Sign In"
        lead="Access your saved profile, delivery addresses, and wishlist."
      >
        {reasonParam === "session_expired" ? (
          <p
            className="auth-alert auth-alert-error"
            role="alert"
            data-testid="auth-session-expired-alert"
          >
            Your session has expired. Please sign in again to continue.
          </p>
        ) : null}

        {errorParam === "callback_failed" ? (
          <p
            className="auth-alert auth-alert-error"
            role="alert"
            data-testid="auth-callback-error-alert"
          >
            Sign-in verification link expired or invalid. Please sign in again.
          </p>
        ) : null}

        <SignInForm nextPath={nextPath} />
      </RoyalAuthShell>
    </StorefrontShell>
  );
}
