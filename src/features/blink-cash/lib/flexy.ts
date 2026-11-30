// Merchant wallets + Flexy (top-ups / cards) view models, defensive normalizers for blink-server's
// /blink-cash/admin/{merchant-wallets,flexy/*} payloads (hand-typed: not in the generated client).
// Pure: no I/O, so it is unit-tested.

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" ? (v as Raw) : {});
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Blink's Chargily Pro balance below this (DA) shows a warning. */
export const FLEXY_LOW_BALANCE = 50_000;

export interface MerchantStoreRef {
  id: string;
  name: string;
}
export interface MerchantRef {
  userId: string;
  name: string | null;
  phone: string | null;
  stores: MerchantStoreRef[];
}
export interface MerchantWalletRow extends MerchantRef {
  email: string | null;
  balance: number;
  held: number;
  status: "active" | "frozen";
  lastEntryAt: string | null;
  flexySpent30d: number;
}
export interface MerchantEntry {
  id: string;
  kind: string;
  amount: number;
  balanceAfter: number;
  memo: string | null;
  refType: string | null;
  refId: string | null;
  createdAt: string;
  actorName: string | null;
}
export interface MerchantWalletDetail {
  balance: number;
  held: number;
  status: "active" | "frozen";
  merchant: MerchantRef;
  entries: MerchantEntry[];
  total: number;
}

const stores = (v: unknown): MerchantStoreRef[] =>
  arr(v).map((s) => {
    const r = obj(s);
    return { id: String(r.id ?? ""), name: str(r.name) ?? "—" };
  });
const status = (v: unknown): "active" | "frozen" => (v === "frozen" ? "frozen" : "active");
const merchantRef = (r: Raw): MerchantRef => ({ userId: String(r.user_id ?? ""), name: str(r.name), phone: str(r.phone), stores: stores(r.stores) });

export function normalizeMerchantWallets(data: unknown): { rows: MerchantWalletRow[]; total: number } {
  const d = obj(data);
  const rows = arr(d.items).map((i) => {
    const r = obj(i);
    return {
      ...merchantRef(r),
      email: str(r.email),
      balance: num(r.balance),
      held: num(r.held),
      status: status(r.status),
      lastEntryAt: str(r.last_entry_at),
      flexySpent30d: num(r.flexy_spent_30d),
    };
  });
  return { rows, total: num(d.total) || rows.length };
}

export function normalizeMerchantWalletDetail(data: unknown): MerchantWalletDetail {
  const d = obj(data);
  const entries = arr(d.entries).map((e) => {
    const r = obj(e);
    return {
      id: String(r.id ?? ""),
      kind: String(r.kind ?? ""),
      amount: num(r.amount),
      balanceAfter: num(r.balance_after),
      memo: str(r.memo),
      refType: str(r.ref_type),
      refId: str(r.ref_id),
      createdAt: String(r.created_at ?? ""),
      actorName: str(r.actor_name),
    };
  });
  return {
    balance: num(d.balance),
    held: num(d.held),
    status: status(d.status),
    merchant: merchantRef(obj(d.merchant)),
    entries,
    total: num(d.total) || entries.length,
  };
}

export interface FlexyOrder {
  id: string;
  createdAt: string;
  merchant: { userId: string; name: string | null };
  store: { id: string; name: string | null };
  kind: string;
  operator: string | null;
  phone: string | null;
  voucherName: string | null;
  faceValue: number;
  price: number;
  providerAmount: number;
  status: string;
  providerStatus: string | null;
  errorCode: string | null;
}
export interface FlexyTotals {
  count: number;
  faceValue: number;
  price: number;
  providerAmount: number;
  blinkMargin: number;
}

export function normalizeFlexyOrder(data: unknown): FlexyOrder {
  const r = obj(data);
  const m = obj(r.merchant);
  const s = obj(r.store);
  return {
    id: String(r.id ?? ""),
    createdAt: String(r.created_at ?? ""),
    merchant: { userId: String(m.user_id ?? ""), name: str(m.name) },
    store: { id: String(s.id ?? ""), name: str(s.name) },
    kind: String(r.kind ?? ""),
    operator: str(r.operator),
    phone: str(r.phone),
    voucherName: str(r.voucher_name),
    faceValue: num(r.face_value),
    price: num(r.price),
    providerAmount: num(r.provider_amount),
    status: String(r.status ?? ""),
    providerStatus: str(r.provider_status),
    errorCode: str(r.error_code),
  };
}

export function normalizeFlexyOrders(data: unknown): { rows: FlexyOrder[]; total: number; totals: FlexyTotals } {
  const d = obj(data);
  const t = obj(d.totals);
  const rows = arr(d.items).map(normalizeFlexyOrder);
  return {
    rows,
    total: num(d.total) || rows.length,
    totals: { count: num(t.count), faceValue: num(t.face_value), price: num(t.price), providerAmount: num(t.provider_amount), blinkMargin: num(t.blink_margin) },
  };
}

export interface FlexySettings {
  topup: number | null;
  voucher: number | null;
}
export function normalizeFlexySettings(data: unknown): FlexySettings {
  const d = obj(data);
  const pct = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  return { topup: pct(d.topup), voucher: pct(d.voucher) };
}

/** Form text -> a commission %, `null` (blank = env default) or `undefined` (invalid: 0 <= pct < 100). */
export function parseCommission(raw: string): number | null | undefined {
  const s = raw.trim().replace(",", ".");
  if (!s) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return undefined;
  const n = Number(s);
  return n >= 0 && n < 100 ? n : undefined;
}

export const isLowFlexyBalance = (balance: number) => balance < FLEXY_LOW_BALANCE;

/** Orders staff can re-check against the provider. */
export const canRefreshOrder = (status: string) => status === "pending" || status === "unknown";

export const FLEXY_STATUS_VARIANT: Record<string, "success" | "warning" | "danger" | "info" | "default"> = {
  pending: "warning",
  sent: "success",
  unknown: "warning",
  refunded: "info",
  failed: "danger",
  rejected: "danger",
  expired: "default",
};

/** Balance after a signed adjustment (can be negative: the server decides whether that is allowed). */
export const balanceAfter = (balance: number, signedAmount: number) => Math.round((balance + signedAmount) * 100) / 100;
