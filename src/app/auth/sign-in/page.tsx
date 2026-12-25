import { redirect } from "next/navigation";
import { AuthRouteAlerts } from "@/components/auth/AuthRouteAlerts";
import { RoyalAuthShell } from "@/components/auth/RoyalAuthShell";
import { SignInForm } from "@/components/auth/SignInForm";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import { getCurrentSessionContext } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : undefined;
  const nextPath = sanitizeRedirectPath(rawNext, "/account");
  const errorParam = typeof params.error === "string" ? params.error : null;
  const reasonParam = typeof params.reason === "string" ? params.reason : null;

  const session = await getCurrentSessionContext();
  if (session) {
    redirect(nextPath);
  }

  return (
    <StorefrontShell>
      <RoyalAuthShell
        variant="signIn"
        eyebrow="MEMBER ACCESS"
        headingId="signin-heading"
        heading="Welcome Back to THRISHU’S"
        badge="Customer Sign In"
        lead="Access your saved profile, delivery addresses, and wishlist."
      >
        <AuthRouteAlerts
          sessionExpired={reasonParam === "session_expired"}
          callbackFailed={errorParam === "callback_failed"}
        />

        <SignInForm nextPath={nextPath} />
      </RoyalAuthShell>
    </StorefrontShell>
  );
}
