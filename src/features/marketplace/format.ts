// Display helpers for the Marketplace (pure; fixed Algiers clock so server and client agree).

export function formatDa(n: number | null | undefined, locale = "en"): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return `${Math.round(n).toLocaleString(locale)} Da`;
}

export function formatCount(n: number | null | undefined, locale = "en"): string {
  return n === null || n === undefined ? "—" : n.toLocaleString(locale);
}

export function formatRating(n: number | null | undefined): string {
  return n === null || n === undefined || n <= 0 ? "—" : n.toFixed(1);
}

export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => Array.from(w)[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}
