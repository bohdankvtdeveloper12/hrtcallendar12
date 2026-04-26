/** Heuristic: string is likely openable as http(s) in the browser. */
export function looksLikeHttpUrl(s: string): boolean {
  const t = s.trim();
  if (!t) return false;
  if (/^https?:\/\//i.test(t)) return true;
  if (/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(\/|$)/i.test(t)) return true;
  return false;
}

export function normalizeUrlForOpen(s: string): string {
  const t = s.trim();
  if (!t) return "";
  if (/^https?:\/\//i.test(t)) return t;
  return `https://${t}`;
}

/** Short label for schedule / AI (hostname preferred). */
export function resourceHostnameLabel(caption: string): string {
  const t = caption.trim();
  if (!t) return "";
  try {
    const url = normalizeUrlForOpen(t);
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return t.length > 36 ? `${t.slice(0, 35).trimEnd()}…` : t;
  }
}
