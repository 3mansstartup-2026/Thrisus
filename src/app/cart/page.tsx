import type { Metadata } from "next";
import { CartView } from "@/components/checkout/CartView";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { getCartSnapshotForPage } from "@/lib/checkout/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shopping Bag | THRISUS Royal Adornments",
  robots: { index: false, follow: false },
};

export default async function CartPage() {
  const initialCart = await getCartSnapshotForPage();

  return (
    <StorefrontShell bagCount={initialCart.totalQuantity}>
      <CartView initialCart={initialCart} />
    </StorefrontShell>
  );
}
