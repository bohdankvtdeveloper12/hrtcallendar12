/**
 * Compact initials for small UI (board nodes, chips). Full string stays in data / Today.
 */
export function abbreviateMedicationLabel(raw: string, maxLetters = 4): string {
  const s = raw.trim();
  if (!s) return "";
  if (s.length <= maxLetters) return s.toUpperCase();

  const parts = s.split(/[\s/,\-]+/).filter(Boolean);
  if (parts.length >= 2) {
    const initials = parts
      .map((w) => w.charAt(0))
      .join("")
      .toUpperCase()
      .slice(0, maxLetters);
    if (initials.length >= 2) return initials;
  }

  return s.slice(0, maxLetters).toUpperCase();
}
