import Link from "next/link";
import { AccountNav } from "@/components/account/AccountNav";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { requireUser } from "@/lib/auth/session";
import {
  getCustomerWishlistProductIds,
  listCustomerAddresses,
} from "@/lib/customer/service";

export const dynamic = "force-dynamic";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireUser("/account");
  const params = await searchParams;
  const isForbidden = params.error === "forbidden";

  const [addresses, wishlistIds] = await Promise.all([
    listCustomerAddresses(session.user.id).catch(() => []),
    getCustomerWishlistProductIds(session.user.id).catch(() => []),
  ]);

  return (
    <StorefrontShell wishlistCount={wishlistIds.length}>
      <div className="thrisus-account-page">
        <div className="thrisus-account-header thrisus-account-hero">
          <div>
            <h1 id="account-heading">Your Account</h1>
            <p className="auth-lead">
              Manage your profile, delivery addresses, saved wishlist, and orders.
            </p>
          </div>
          <span className="smoke-badge" data-testid="account-role-badge">
            {session.staffRole ? `Staff: ${session.staffRole}` : "Customer"}
          </span>
        </div>

        <AccountNav />

        {isForbidden ? (
          <p className="auth-alert auth-alert-error" role="alert">
            You do not have permission to access that staff area.
          </p>
        ) : null}

        <div className="thrisus-account-grid">
          <section className="auth-card" aria-labelledby="profile-form-heading">
            <h2 id="profile-form-heading">Personal details</h2>
            <p className="auth-lead">
              Roles and permissions are managed server-side only.
            </p>

            <ProfileForm
              email={session.user.email ?? ""}
              initialDisplayName={session.profile?.display_name ?? ""}
              initialPhone={session.profile?.phone ?? ""}
            />
          </section>

          <section
            className="thrisus-account-overview"
            aria-label="Account shortcuts"
          >
            <article className="auth-card">
              <h2>Address Book</h2>
              <p className="auth-lead">
                {addresses.length === 0
                  ? "No saved delivery addresses yet."
                  : `${addresses.length} saved delivery ${
                      addresses.length === 1 ? "address" : "addresses"
                    }.`}
              </p>
              <Link href="/account/addresses" className="smoke-action-link">
                Manage addresses
              </Link>
            </article>

            <article className="auth-card">
              <h2>Saved Wishlist</h2>
              <p className="auth-lead">
                {wishlistIds.length === 0
                  ? "No saved pieces yet."
                  : `${wishlistIds.length} saved ${
                      wishlistIds.length === 1 ? "piece" : "pieces"
                    } in your wishlist.`}
              </p>
              <Link href="/wishlist" className="smoke-action-link">
                View wishlist
              </Link>
            </article>

            <article className="auth-card">
              <h2>Order History</h2>
              <p className="auth-lead">
                No orders placed yet. Your confirmed orders will appear here.
              </p>
              <Link href="/account/orders" className="smoke-action-link">
                View order history
              </Link>
            </article>
          </section>
        </div>
      </div>
    </StorefrontShell>
  );
}
