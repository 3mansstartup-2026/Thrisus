import { redirect } from "next/navigation";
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
      <div className="thrisus-account-page">
        <section className="auth-card" aria-labelledby="signin-heading">
          <div className="thrisus-account-card__head">
            <h1 id="signin-heading">Sign in to your account</h1>
            <span className="smoke-badge">Customer Sign In</span>
          </div>
          <p className="auth-lead">
            Access your saved profile, delivery addresses, and wishlist.
          </p>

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
        </section>
      </div>
    </StorefrontShell>
  );
}
