// Pure helpers that turn a write tool's dry-run preview ({ current, would,
// side_effects, ... }) into rows for the assistant's confirmation card.

export interface PreviewRow {
  key: string;
  value: string;
}

const MAX_VALUE = 160;

export function formatValue(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "string") return v.length > MAX_VALUE ? `${v.slice(0, MAX_VALUE - 1)}…` : v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  let json: string;
  try {
    json = JSON.stringify(v);
  } catch {
    return "…";
  }
  return json.length > MAX_VALUE ? `${json.slice(0, MAX_VALUE - 1)}…` : json;
}

/** One row per key; a nested plain object is flattened one level (`store.name`). */
export function toRows(v: unknown): PreviewRow[] {
  if (v === null || v === undefined) return [];
  if (typeof v !== "object" || Array.isArray(v)) return [{ key: "value", value: formatValue(v) }];
  const rows: PreviewRow[] = [];
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    if (val && typeof val === "object" && !Array.isArray(val) && Object.keys(val).length <= 6) {
      for (const [k2, v2] of Object.entries(val as Record<string, unknown>)) rows.push({ key: `${k}.${k2}`, value: formatValue(v2) });
    } else {
      rows.push({ key: k, value: formatValue(val) });
    }
  }
  return rows;
}

export function previewSections(preview: Record<string, unknown>): {
  current: PreviewRow[];
  would: PreviewRow[];
  effects: string[];
  other: PreviewRow[];
} {
  const { current, would, side_effects, ...rest } = preview;
  const effects = Array.isArray(side_effects) ? side_effects.map((e) => formatValue(e)) : side_effects ? [formatValue(side_effects)] : [];
  return { current: toRows(current), would: toRows(would), effects, other: toRows(Object.keys(rest).length ? rest : null) };
}
