/**
 * Ensures post-auth redirect targets stay within the application origin.
 * Rejects protocol-relative URLs, external origins, and non-path strings.
 */
export function sanitizeRedirectPath(
  nextPath: string | null | undefined,
  fallback = "/account"
): string {
  if (!nextPath) {
    return fallback;
  }

  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("://")
  ) {
    return fallback;
  }

  return trimmed;
}
