import { redirect } from "next/navigation";
import { SignInForm } from "@/components/auth/SignInForm";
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

  const session = await getCurrentSessionContext();
  if (session) {
    redirect(nextPath);
  }

  return (
    <div className="smoke-shell">
      <header className="smoke-header">
        <p className="smoke-brand">THRISUS Royal Adornments</p>
        <span className="smoke-badge">Customer Sign In</span>
      </header>

      <main className="smoke-main">
        <section className="auth-card" aria-labelledby="signin-heading">
          <h1 id="signin-heading">Sign in to your account</h1>
          <p className="auth-lead">
            Access your saved profile, addresses, and orders.
          </p>

          {errorParam === "callback_failed" ? (
            <p className="auth-alert auth-alert-error" role="alert">
              Sign-in verification link expired or invalid. Please sign in again.
            </p>
          ) : null}

          <SignInForm nextPath={nextPath} />
        </section>
      </main>

      <footer className="smoke-footer">
        THRISUS Auth Baseline (T0.2) — Cookie sessions via Supabase SSR
      </footer>
    </div>
  );
}
