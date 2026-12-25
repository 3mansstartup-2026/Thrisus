import { redirect } from "next/navigation";
import { RoyalAuthShell } from "@/components/auth/RoyalAuthShell";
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
      <RoyalAuthShell
        variant="signUp"
        eyebrow="MEMBER ACCESS"
        headingId="signup-heading"
        heading="Join THRISHU’S ORNAMENTS"
        badge="Create Account"
        lead="Save delivery addresses and keep your wishlist synced across devices."
      >
        <SignUpForm nextPath={nextPath} />
      </RoyalAuthShell>
    </StorefrontShell>
  );
}
