// Client-safe helper: returns a lightweight resized URL for listing photo cards.
export function thumbUrl(url: string | null | undefined, width = 480): string {
  if (!url) return "";
  if (url.startsWith("/api/uploads/listings/")) {
    const [base] = url.split("?");
    return `${base}?w=${width}`;
  }
  return url;
}
