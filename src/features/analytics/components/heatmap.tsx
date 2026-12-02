import { HEAT_COLORS, HEAT_TEXT, heatStep } from "../lib/metrics";
import type { Cohort } from "../types";

/** Cohort by month: share of customers ordering again. One pink ramp, dark text on every step. */
export function Heatmap({
  cohorts,
  cohortLabel,
  sizeLabel,
  monthLabel,
  fmt,
  empty,
}: {
  cohorts: Cohort[];
  cohortLabel: string;
  sizeLabel: string;
  monthLabel: (n: number) => string;
  fmt: (n: number) => string;
  empty: string;
}) {
  const usable = cohorts.filter((c) => c.size > 0);
  if (!usable.length) return <p className="py-10 text-center text-sm text-subtext">{empty}</p>;
  const cols = usable.reduce((m, c) => Math.max(m, c.months.length), 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-[2px] text-xs tabular-nums">
        <thead>
          <tr className="text-subtext">
            <th className="text-start font-medium px-1 py-1">{cohortLabel}</th>
            <th className="text-end font-medium px-1 py-1">{sizeLabel}</th>
            {Array.from({ length: cols }).map((_, i) => (
              <th key={i} className="font-medium px-1 py-1 text-center whitespace-nowrap">
                {monthLabel(i)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {usable.map((c) => (
            <tr key={c.cohort}>
              <td className="text-start text-text px-1 py-1 whitespace-nowrap">{c.cohort}</td>
              <td className="text-end text-subtext px-1 py-1">{c.size}</td>
              {Array.from({ length: cols }).map((_, i) => {
                const v = c.months[i] ?? null;
                const step = heatStep(v);
                return (
                  <td
                    key={i}
                    className="rounded-[4px] text-center min-w-9 h-7 font-medium"
                    style={step == null ? { background: "var(--muted)", opacity: 0.4 } : { background: HEAT_COLORS[step], color: HEAT_TEXT }}
                  >
                    {v == null ? "" : fmt(v)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
