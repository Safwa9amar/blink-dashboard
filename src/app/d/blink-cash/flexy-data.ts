// Server loaders for the merchant-wallet and Flexy staff pages. blink-server owns the data
// (`/blink-cash/admin/merchant-wallets*`, `/blink-cash/admin/flexy/*`), so these go through
// blinkApi with the operator's token. Not in the generated client (admin-* tags): regenerate later.
import { requirePathAccess } from "@/lib/auth/staff";
import { blinkApi } from "@/lib/blink-api";
import { DUES_ROLES } from "./data";
import { dayRange, toQuery, FLEXY_PAGE, MERCHANT_WALLETS_PAGE, type FlexyFilters, type MerchantWalletFilters } from "@/features/blink-cash/lib/filters";
import {
  normalizeFlexyOrders,
  normalizeFlexySettings,
  normalizeMerchantWalletDetail,
  normalizeMerchantWallets,
  type FlexyOrder,
  type FlexySettings,
  type FlexyTotals,
  type MerchantWalletDetail,
  type MerchantWalletRow,
} from "@/features/blink-cash/lib/flexy";

const SECTION = "/blink-cash";
const BASE = "/blink-cash/admin";
const failure = (r: { status: number; error: string }) => (r.status ? `${r.error} (${r.status})` : r.error);

export async function getMerchantWalletsPage(f: MerchantWalletFilters): Promise<{ rows: MerchantWalletRow[]; total: number; error?: string }> {
  await requirePathAccess(SECTION);
  const qs = toQuery({ q: f.q, status: f.status, page: f.page, limit: MERCHANT_WALLETS_PAGE });
  const res = await blinkApi(`${BASE}/merchant-wallets?${qs}`, { roles: DUES_ROLES });
  if (!res.ok) return { rows: [], total: 0, error: failure(res) };
  return normalizeMerchantWallets(res.data);
}

export async function getMerchantWalletDetail(
  userId: string,
  page: number
): Promise<{ detail: MerchantWalletDetail | null; error?: string }> {
  await requirePathAccess(SECTION);
  const qs = toQuery({ page, limit: MERCHANT_WALLETS_PAGE });
  const res = await blinkApi(`${BASE}/merchant-wallets/${encodeURIComponent(userId)}?${qs}`, { roles: DUES_ROLES });
  if (res.ok) return { detail: normalizeMerchantWalletDetail(res.data) };
  return res.status === 404 ? { detail: null } : { detail: null, error: failure(res) };
}

export interface FlexyPage {
  rows: FlexyOrder[];
  total: number;
  totals: FlexyTotals | null;
  providerBalance: { balance: number; bonus: number } | null;
  /** True when the balance call answered 503 (Flexy off / Chargily unreachable). */
  providerOff: boolean;
  settings: FlexySettings | null;
  error?: string;
}

export async function getFlexyPage(f: FlexyFilters): Promise<FlexyPage> {
  await requirePathAccess(SECTION);
  const { fromIso, toIso } = dayRange(f.from, f.to);
  const qs = toQuery({ q: f.q, status: f.status, kind: f.kind, from: fromIso, to: toIso, page: f.page, limit: FLEXY_PAGE });
  const [orders, balance, settings] = await Promise.all([
    blinkApi(`${BASE}/flexy/orders?${qs}`, { roles: DUES_ROLES }),
    blinkApi<{ balance?: unknown; bonus?: unknown }>(`${BASE}/flexy/balance`, { roles: DUES_ROLES }),
    blinkApi(`${BASE}/flexy/settings`, { roles: DUES_ROLES }),
  ]);
  const o = orders.ok ? normalizeFlexyOrders(orders.data) : null;
  return {
    rows: o?.rows ?? [],
    total: o?.total ?? 0,
    totals: o?.totals ?? null,
    providerBalance: balance.ok ? { balance: Number(balance.data.balance) || 0, bonus: Number(balance.data.bonus) || 0 } : null,
    providerOff: !balance.ok && balance.status === 503,
    settings: settings.ok ? normalizeFlexySettings(settings.data) : null,
    error: orders.ok ? undefined : failure(orders),
  };
}
