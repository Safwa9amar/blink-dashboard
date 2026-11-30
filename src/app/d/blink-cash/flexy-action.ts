"use server";

// Staff writes for merchant wallets + Flexy. Same shape as ops-action.ts: guarded by
// getStaffActor("/blink-cash"), server-owned money rules, translated failures.
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { getStaffActor } from "@/lib/auth/staff";
import { blinkApi, type BlinkApiMethod } from "@/lib/blink-api";
import { blinkApiErrorMessage } from "@/lib/blink-api-errors";
import { knownErrorCode } from "@/features/blink-cash/lib/errors";
import { parseCommission } from "@/features/blink-cash/lib/flexy";
import { DUES_ROLES } from "./data";

export type ActionResult = { ok: true } | { ok: false; error: string };

const enc = encodeURIComponent;
const reasonOk = (r: string) => r.trim().length >= 3 && r.trim().length <= 500;

async function errors() {
  return getTranslations("blink_cash.err");
}

async function call(method: BlinkApiMethod, path: string, body?: unknown): Promise<ActionResult> {
  const actor = await getStaffActor("/blink-cash");
  if (!actor) return { ok: false, error: (await errors())("forbidden") };
  const res = await blinkApi(path, { method, body, roles: DUES_ROLES });
  if (!res.ok) {
    const code = knownErrorCode(res.code);
    // The server's own message is the clearest for limit / insufficient-funds failures.
    if (code === "adjust_limit" || code === "insufficient_funds") return { ok: false, error: res.error || (await errors())(code) };
    if (code) return { ok: false, error: (await errors())(code as never) };
    return { ok: false, error: await blinkApiErrorMessage("blink_cash.ops", res) };
  }
  revalidatePath("/d/blink-cash", "layout");
  return { ok: true };
}

// POST /blink-cash/admin/merchant-wallets/{user_id}/adjust {amount (signed), reason}
export async function adjustMerchantWallet(userId: string, amount: number, reason: string): Promise<ActionResult> {
  if (!Number.isFinite(amount) || amount === 0 || !reasonOk(reason)) return { ok: false, error: (await errors())("invalid") };
  return call("POST", `/blink-cash/admin/merchant-wallets/${enc(userId)}/adjust`, { amount, reason: reason.trim() });
}

// POST /blink-cash/admin/flexy/orders/{id}/refresh
export async function refreshFlexyOrder(id: string): Promise<ActionResult> {
  return call("POST", `/blink-cash/admin/flexy/orders/${enc(id)}/refresh`, {});
}

// PUT /blink-cash/admin/flexy/settings {topup, voucher} (null = env default)
export async function saveFlexySettings(topup: string, voucher: string): Promise<ActionResult> {
  const a = parseCommission(topup);
  const b = parseCommission(voucher);
  if (a === undefined || b === undefined) return { ok: false, error: (await errors())("invalid") };
  return call("PUT", "/blink-cash/admin/flexy/settings", { topup: a, voucher: b });
}
