"use client";

import { useLanguage } from "@/components/layout/LanguageContext";

export function AuthRouteAlerts({
  sessionExpired,
  callbackFailed,
}: {
  sessionExpired: boolean;
  callbackFailed: boolean;
}) {
  const { t } = useLanguage();

  return (
    <>
      {sessionExpired ? (
        <p
          className="auth-alert auth-alert-error"
          role="alert"
          data-testid="auth-session-expired-alert"
        >
          {t.auth.sessionExpiredAlert}
        </p>
      ) : null}

      {callbackFailed ? (
        <p
          className="auth-alert auth-alert-error"
          role="alert"
          data-testid="auth-callback-error-alert"
        >
          {t.auth.callbackFailedAlert}
        </p>
      ) : null}
    </>
  );
}
