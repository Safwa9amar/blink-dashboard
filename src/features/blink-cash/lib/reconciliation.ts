// GET /blink-cash/admin/reconciliation (spec §1): per-wallet ledger balance vs the
// derived balance, plus totals. The exact JSON isn't pinned in the spec, so the
// normaliser accepts the obvious spellings and never throws on a missing field.

export interface ReconMismatch {
  userId: string;
  /** Which wallet drifted (customer wallets are checked against the sum of their entries). */
  role: "rider" | "customer";
  name: string | null;
  ledger: number;
  derived: number;
  diff: number;
}
export interface ReconTotals {
  mismatches: ReconMismatch[];
  circulation: number;
  held: number;
  wallets: number;
  drift: number;
}
export interface Reconciliation extends ReconTotals {
  /** Customer wallets, reported apart so the rider figures keep their meaning; null from an older server. */
  customer: ReconTotals | null;
}

const n = (...vs: unknown[]) => {
  for (const v of vs) {
    const x = Number(v);
    if (v !== null && v !== undefined && v !== "" && Number.isFinite(x)) return x;
  }
  return 0;
};
const o = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

function mismatchRows(list: unknown[], role: ReconMismatch["role"]): ReconMismatch[] {
  return list.map((raw) => {
    const m = o(raw);
    const ledger = n(m.ledger_balance, m.ledger, m.balance);
    const derived = n(m.derived_balance, m.derived, m.expected);
    return {
      userId: String(m.user_id ?? m.userId ?? ""),
      role,
      name: typeof m.name === "string" && m.name ? m.name : null,
      ledger,
      derived,
      diff: n(m.diff, m.difference, ledger - derived),
    };
  });
}

function totalsOf(t: Record<string, unknown>, mismatches: ReconMismatch[], fallback: Record<string, unknown> = {}): ReconTotals {
  return {
    mismatches,
    circulation: n(t.circulation, t.balance, t.total_balance, fallback.circulation),
    held: n(t.held, t.total_held, fallback.held),
    wallets: n(t.wallets, t.wallet_count, fallback.wallets),
    drift: n(t.drift, t.drift_count, fallback.drift_count, mismatches.length),
  };
}

export function normalizeReconciliation(payload: unknown): Reconciliation {
  const body = o(payload);
  const list = Array.isArray(body.mismatches) ? (body.mismatches as unknown[]) : Array.isArray(body.drift) ? (body.drift as unknown[]) : null;
  if (!list && !body.totals) throw new Error("Unexpected response from /blink-cash/admin/reconciliation");
  const rider = totalsOf(o(body.totals), mismatchRows(list ?? [], "rider"), body);
  const customer =
    body.customer_totals || Array.isArray(body.customer_mismatches)
      ? totalsOf(
          o(body.customer_totals),
          mismatchRows(Array.isArray(body.customer_mismatches) ? (body.customer_mismatches as unknown[]) : [], "customer")
        )
      : null;
  return { ...rider, customer };
}
