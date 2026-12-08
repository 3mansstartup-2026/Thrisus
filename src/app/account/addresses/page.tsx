import { AccountNav } from "@/components/account/AccountNav";
import { AddressBookClient } from "@/components/account/AddressBookClient";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { requireUser } from "@/lib/auth/session";
import {
  getCustomerWishlistProductIds,
  listCustomerAddresses,
} from "@/lib/customer/service";

export const dynamic = "force-dynamic";

export default async function AccountAddressesPage() {
  const session = await requireUser("/account/addresses");
  const [addresses, wishlistIds] = await Promise.all([
    listCustomerAddresses(session.user.id).catch(() => []),
    getCustomerWishlistProductIds(session.user.id).catch(() => []),
  ]);

  return (
    <StorefrontShell wishlistCount={wishlistIds.length}>
      <div className="thrisus-account-page">
        <div className="thrisus-account-header">
          <div>
            <h1>Address Book</h1>
            <p className="auth-lead">
              Add or update delivery addresses for Indian PIN codes.
            </p>
          </div>
          <span className="smoke-badge" data-testid="account-role-badge">
            {session.staffRole ? `Staff: ${session.staffRole}` : "Customer"}
          </span>
        </div>

        <AccountNav />

        <AddressBookClient initialAddresses={addresses} />
      </div>
    </StorefrontShell>
  );
}
