import { ProfileForm } from "@/components/auth/ProfileForm";
import { requireUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireUser("/account");
  const params = await searchParams;
  const isForbidden = params.error === "forbidden";

  return (
    <div className="smoke-shell">
      <header className="smoke-header">
        <p className="smoke-brand">THRISUS Royal Adornments</p>
        <span className="smoke-badge" data-testid="account-role-badge">
          {session.staffRole ? `Staff: ${session.staffRole}` : "Customer"}
        </span>
      </header>

      <main className="smoke-main">
        <section className="auth-card" aria-labelledby="account-heading">
          <h1 id="account-heading">Your profile</h1>
          <p className="auth-lead">
            Manage your account contact details. Roles are managed server-side only.
          </p>

          {isForbidden ? (
            <p className="auth-alert auth-alert-error" role="alert">
              You do not have permission to access that staff area.
            </p>
          ) : null}

          <ProfileForm
            email={session.user.email ?? ""}
            initialDisplayName={session.profile?.display_name ?? ""}
            initialPhone={session.profile?.phone ?? ""}
          />
        </section>
      </main>

      <footer className="smoke-footer">
        THRISUS Account Baseline (T0.2) — RLS-enforced user profile
      </footer>
    </div>
  );
}
