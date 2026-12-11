/**
 * Shared client-safe error classification and user-friendly formatting for
 * Supabase Auth OTP and SMS hook failures.
 */

export function isSmsHookFailureMessage(message?: string | null): boolean {
  if (!message) return false;
  const normalized = message.toLowerCase();
  return (
    normalized.includes("returned from hook") ||
    normalized.includes("send-sms") ||
    normalized.includes("sms gateway") ||
    normalized.includes("failed to deliver sms") ||
    (normalized.includes("hook") && normalized.includes("502"))
  );
}

export function formatAuthOtpError(
  errorMessage: string | undefined,
  fallback: string
): string {
  if (!errorMessage) return fallback;
  if (isSmsHookFailureMessage(errorMessage)) {
    return "SMS OTP delivery is temporarily unavailable (SMS gateway returned 502). Please verify via Email OTP instead.";
  }
  return errorMessage;
}
