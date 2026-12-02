"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui";
import { compact, fmtInt, type StackRow } from "../lib/metrics";

export interface Series {
  key: string;
  label: string;
  color: string;
}

interface TipProps {
  active?: boolean;
  label?: string;
  payload?: { dataKey?: string; value?: number }[];
}

function Tip({
  active,
  label,
  payload,
  series,
  fmt,
  totalLabel,
  rtl,
}: TipProps & { series: Series[]; fmt: (n: number) => string; totalLabel: string; rtl: boolean }) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((a, p) => a + Number(p.value ?? 0), 0);
  return (
    <div
      className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-lg"
      dir={rtl ? "rtl" : "ltr"}
      style={{ color: "var(--text)" }}
    >
      <p className="font-semibold mb-1">{label}</p>
      {series.map((s) => {
        const p = payload.find((x) => x.dataKey === s.key);
        return (
          <p key={s.key} className="flex items-center gap-2 tabular-nums">
            <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ background: s.color }} />
            <span className="text-subtext">{s.label}</span>
            <span className="ms-auto ps-3 font-medium">{fmt(Number(p?.value ?? 0))}</span>
          </p>
        );
      })}
      <p className="flex mt-1 pt-1 border-t border-border tabular-nums font-semibold">
        <span>{totalLabel}</span>
        <span className="ms-auto ps-3">{fmt(total)}</span>
      </p>
    </div>
  );
}

/**
 * Stacked columns: one axis, bars capped at 24px with a 2px surface gap between
 * segments, a legend, a hover tooltip, and a table view of the same numbers.
 */
export function StackedBars({
  rows,
  series,
  unit,
  totalLabel,
  showTable,
  hideTable,
  periodLabel,
  empty,
  height = 240,
}: {
  rows: StackRow[];
  series: Series[];
  unit: string;
  totalLabel: string;
  showTable: string;
  hideTable: string;
  periodLabel: string;
  empty: string;
  height?: number;
}) {
  const locale = useLocale();
  const rtl = locale === "ar";
  const [table, setTable] = useState(false);
  const hasData = rows.some((r) => series.some((s) => Number(r[s.key]) !== 0));
  // Charts read left to right; in Arabic the timeline runs right to left.
  const data = rtl ? [...rows].reverse() : rows;
  const fmt = (n: number) => `${fmtInt(n, locale)} ${unit}`;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-subtext">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
        {hasData && (
          <Button variant="secondary" size="xs" onClick={() => setTable((v) => !v)} aria-pressed={table}>
            {table ? hideTable : showTable}
          </Button>
        )}
      </div>

      {!hasData ? (
        <p className="py-12 text-center text-sm text-subtext">{empty}</p>
      ) : table ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start tabular-nums">
            <thead>
              <tr className="border-b border-border text-[11px] uppercase tracking-wider text-subtext">
                <th className="py-2 pe-3 text-start font-semibold">{periodLabel}</th>
                {series.map((s) => (
                  <th key={s.key} className="py-2 px-3 text-end font-semibold">
                    {s.label}
                  </th>
                ))}
                <th className="py-2 ps-3 text-end font-semibold">{totalLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="py-1.5 pe-3 text-start">{r.label}</td>
                  {series.map((s) => (
                    <td key={s.key} className="py-1.5 px-3 text-end">
                      {fmtInt(Number(r[s.key]), locale)}
                    </td>
                  ))}
                  <td className="py-1.5 ps-3 text-end font-semibold">{fmtInt(r.total, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div dir="ltr" style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barCategoryGap="20%">
              <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "var(--subtext)" }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={12}
              />
              <YAxis
                orientation={rtl ? "right" : "left"}
                width={40}
                tick={{ fontSize: 10, fill: "var(--subtext)" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => compact(Number(v), locale)}
                allowDecimals={false}
              />
              <Tooltip content={(p) => <Tip {...(p as unknown as TipProps)} series={series} fmt={fmt} totalLabel={totalLabel} rtl={rtl} />} cursor={{ fill: "var(--muted)", opacity: 0.5 }} isAnimationActive={false} />
              {series.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  stackId="a"
                  fill={s.color}
                  stroke="var(--card)"
                  strokeWidth={2}
                  maxBarSize={24}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
