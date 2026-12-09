import type { Metadata } from "next";
import { CheckoutView } from "@/components/checkout/CheckoutView";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { getCartSnapshotForPage } from "@/lib/checkout/service";
import { listCustomerAddresses } from "@/lib/customer/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Express Checkout | THRISUS Royal Adornments",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const [session, initialCart] = await Promise.all([
    getCurrentSessionContext(),
    getCartSnapshotForPage(),
  ]);

  const savedAddresses = session
    ? await listCustomerAddresses(session.user.id).catch(() => [])
    : [];

  return (
    <StorefrontShell bagCount={initialCart.totalQuantity}>
      <CheckoutView
        initialCart={initialCart}
        isAuthenticated={Boolean(session)}
        savedAddresses={savedAddresses}
      />
    </StorefrontShell>
  );
}
