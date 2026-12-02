import { barWidth } from "../lib/metrics";

export interface HBarItem {
  key: string;
  label: string;
  value: number;
  /** Already formatted value text. */
  text: string;
}

/** Horizontal bars in plain HTML: they flip with the page direction on their own. */
export function HBars({ items, color = "var(--primary)", empty }: { items: HBarItem[]; color?: string; empty: string }) {
  const max = items.reduce((m, i) => Math.max(m, i.value), 0);
  if (!items.length || max <= 0) return <p className="py-10 text-center text-sm text-subtext">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.key} className="text-xs">
          <div className="flex items-baseline justify-between gap-3 mb-1">
            <span className="text-text truncate">{i.label}</span>
            <span className="tabular-nums text-subtext shrink-0">{i.text}</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${barWidth(i.value, max)}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
