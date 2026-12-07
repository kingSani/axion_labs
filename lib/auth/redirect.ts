export function getSafeRedirect(
  next: string | null | undefined,
  fallback = "/",
): string {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.startsWith("/auth/")
  ) {
    return fallback;
  }
  return next;
}

export function getRedirectTarget(nextParam: string | null): string {
  const fromParam = getSafeRedirect(nextParam, "");
  if (fromParam) return fromParam;

  if (typeof window !== "undefined" && document.referrer) {
    try {
      const ref = new URL(document.referrer);
      if (ref.origin === window.location.origin) {
        return getSafeRedirect(`${ref.pathname}${ref.search}${ref.hash}`, "/");
      }
    } catch {
      // ignore invalid referrer
    }
  }

  return "/";
}
