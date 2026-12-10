import { RoyalProfileView } from "@/components/account/RoyalProfileView";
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

  const userMetadata = (session.user.user_metadata ?? {}) as Record<
    string,
    unknown
  >;
  const metadataName =
    typeof userMetadata.full_name === "string"
      ? userMetadata.full_name
      : typeof userMetadata.display_name === "string"
        ? userMetadata.display_name
        : "";
  const metadataCity =
    typeof userMetadata.default_city === "string"
      ? userMetadata.default_city
      : "";
  const metadataPhone =
    typeof userMetadata.phone === "string" ? userMetadata.phone : "";

  const resolvedName = session.profile?.display_name || metadataName;
  const resolvedPhone =
    session.profile?.phone || session.user.phone || metadataPhone;
  const roleLabel = session.staffRole ? `Staff: ${session.staffRole}` : "Customer";

  return (
    <StorefrontShell wishlistCount={wishlistIds.length}>
      <div className="thrisus-account-page">
        <RoyalProfileView
          initialName={resolvedName}
          initialPhone={resolvedPhone}
          email={session.user.email ?? ""}
          initialCity={metadataCity}
          roleLabel={roleLabel}
          addressCount={addresses.length}
          wishlistCount={wishlistIds.length}
          isForbidden={isForbidden}
        />
      </div>
    </StorefrontShell>
  );
}
