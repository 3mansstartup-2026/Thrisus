let inFlightCartTotalPromise: Promise<number | null> | null = null;

export async function readCartTotalQuantity(res: Response): Promise<number | null> {
  if (!res.ok) return null;
  const payload = (await res.json()) as {
    ok?: boolean;
    cart?: { totalQuantity?: number };
  } | null;
  return payload?.ok && typeof payload.cart?.totalQuantity === "number"
    ? payload.cart.totalQuantity
    : null;
}

/**
 * Deduplicates concurrent GET /api/cart requests (e.g. React StrictMode double mounts)
 * into a single in-flight network request.
 */
export function fetchCartTotalQuantityOnce(
  fetcher: typeof fetch = fetch
): Promise<number | null> {
  if (inFlightCartTotalPromise) {
    return inFlightCartTotalPromise;
  }

  inFlightCartTotalPromise = fetcher("/api/cart", { cache: "no-store" })
    .then(readCartTotalQuantity)
    .catch(() => null)
    .finally(() => {
      inFlightCartTotalPromise = null;
    });

  return inFlightCartTotalPromise;
}

export function shouldSkipBackgroundCartSync(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname === "/auth" || pathname.startsWith("/auth/");
}
