import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth/SignUpForm";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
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
    <StorefrontShell>
      <div className="thrisus-account-page">
        <section className="auth-card" aria-labelledby="signup-heading">
          <div className="thrisus-account-card__head">
            <h1 id="signup-heading">Create your THRISUS account</h1>
            <span className="smoke-badge">Create Account</span>
          </div>
          <p className="auth-lead">
            Save delivery addresses and keep your wishlist synced across devices.
          </p>
          <SignUpForm nextPath={nextPath} />
        </section>
      </div>
    </StorefrontShell>
  );
}
