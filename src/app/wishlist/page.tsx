import { AccountNav } from "@/components/account/AccountNav";
import { WishlistView } from "@/components/account/WishlistView";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { listCustomerWishlist } from "@/lib/customer/service";

export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const session = await getCurrentSessionContext();
  const items = session
    ? await listCustomerWishlist(session.user.id).catch(() => [])
    : [];

  return (
    <StorefrontShell wishlistCount={items.length}>
      <div className="thrisus-account-page">
        <div className="thrisus-account-header">
          <div>
            <h1>Your Wishlist</h1>
            <p className="auth-lead">
              Keep track of your favorite bridal and festive adornments.
            </p>
          </div>
          {session ? (
            <span className="smoke-badge" data-testid="account-role-badge">
              {session.staffRole ? `Staff: ${session.staffRole}` : "Customer"}
            </span>
          ) : null}
        </div>

        {session ? <AccountNav /> : null}

        <WishlistView isAuthenticated={Boolean(session)} initialItems={items} />
      </div>
    </StorefrontShell>
  );
}
