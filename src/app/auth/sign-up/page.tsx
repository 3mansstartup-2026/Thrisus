import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth/SignUpForm";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import { getCurrentSessionContext } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : undefined;
  const nextPath = sanitizeRedirectPath(rawNext, "/account");

  const session = await getCurrentSessionContext();
  if (session) {
    redirect(nextPath);
  }

  return (
    <div className="smoke-shell">
      <header className="smoke-header">
        <p className="smoke-brand">THRISUS Royal Adornments</p>
        <span className="smoke-badge">Create Account</span>
      </header>

      <main className="smoke-main">
        <section className="auth-card" aria-labelledby="signup-heading">
          <h1 id="signup-heading">Create your THRISUS account</h1>
          <p className="auth-lead">
            Save delivery details and view your order history.
          </p>
          <SignUpForm nextPath={nextPath} />
        </section>
      </main>

      <footer className="smoke-footer">
        THRISUS Auth Baseline (T0.2) — Cookie sessions via Supabase SSR
      </footer>
    </div>
  );
}
