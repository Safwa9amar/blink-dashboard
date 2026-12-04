"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getStaffActor, hasStaffRole } from "@/lib/auth/staff";
import { revalidatePath } from "next/cache";
import { profilePatch, type PeopleFilters } from "@/features/users";
import { exportPeople, queryPeople, sanitizeFilters, type PeoplePage } from "../users/people-queries";
import { parseDelivery, type StoreDelivery } from "@/features/merchants/delivery";

// Mutations run through the service-role client (past RLS) and are gated by
// hasStaffRole. Every write is constrained to `role='merchant'`.

const PATH = "/merchants";

export async function searchMerchants(input: Partial<PeopleFilters> & { offset?: number }): Promise<PeoplePage> {
  if (!(await getStaffActor(PATH))) return { rows: [], total: 0, migrationPending: false, error: "forbidden" };
  return queryPeople("merchant", sanitizeFilters(input), input.offset ?? 0);
}

export async function exportMerchants(input: Partial<PeopleFilters>) {
  if (!(await getStaffActor(PATH))) return { error: "forbidden" };
  return exportPeople("merchant", sanitizeFilters(input));
}

export async function updateMerchant(
  merchantId: string,
  data: {
    first_name?: string;
    last_name?: string;
    email?: string;
    wilaya?: string;
  }
) {
  if (!(await hasStaffRole("super_admin", "commerce_admin", "hr_admin"))) {
    return { error: "Not authorized" };
  }

  const patch = profilePatch(data);
  if (!patch) return { error: "Invalid data" };

  const supabase = await createAdminClient();

  // Staff accounts are managed on /access only.
  const { data: rows, error } = await supabase
    .from("users")
    .update(patch)
    .eq("id", merchantId)
    .eq("role", "merchant")
    .is("staff_role", null)
    .select("id");

  if (error) {
    return { error: error.message };
  }
  if (!rows?.length) return { error: "Not found, or a staff account (managed on the Access page)" };

  revalidatePath("/d/merchants");
  return { error: null };
}

export async function deleteMerchant(merchantId: string) {
  // Deletion is destructive — reserve it for super_admin even though others can edit.
  if (!(await hasStaffRole("super_admin"))) {
    return { error: "Not authorized" };
  }

  const supabase = await createAdminClient();

  const { data: rows, error } = await supabase
    .from("users")
    .delete()
    .eq("id", merchantId)
    .eq("role", "merchant")
    .is("staff_role", null)
    .select("id");

  if (error) {
    return { error: error.message };
  }
  if (!rows?.length) return { error: "Not found, or a staff account (managed on the Access page)" };

  revalidatePath("/d/merchants");
  return { error: null };
}

// ── Store delivery configuration (Blink staff only) ─────────────────────────────
// Merchants can no longer change delivery_fee / min_order / delivery_time from the
// app; only these staff roles can, for any store (any status).

const DELIVERY_ROLES = ["super_admin", "commerce_admin", "ops_admin"] as const;

export interface MerchantStoreRow {
  id: string;
  name: string;
  status: string | null;
  delivery_fee: number;
  min_order: number;
  delivery_time: string | null;
}

export async function listMerchantStores(
  merchantId: string
): Promise<{ error: string | null; stores: MerchantStoreRow[] }> {
  if (!(await hasStaffRole(...DELIVERY_ROLES))) return { error: "Not authorized", stores: [] };
  const supabase = await createAdminClient();
  const { data, error } = await supabase
    .from("stores")
    .select("id, name, status, delivery_fee, min_order, delivery_time")
    .eq("owner_id", merchantId)
    .order("created_at", { ascending: true });
  if (error) return { error: error.message, stores: [] };
  return {
    error: null,
    stores: (data ?? []).map((s) => ({
      id: s.id as string,
      name: s.name as string,
      status: (s.status as string | null) ?? null,
      delivery_fee: Number(s.delivery_fee ?? 0),
      min_order: Number(s.min_order ?? 0),
      delivery_time: (s.delivery_time as string | null) ?? null,
    })),
  };
}

export async function updateStoreDelivery(
  storeId: string,
  input: { delivery_fee: unknown; min_order: unknown; delivery_time: unknown }
): Promise<{ error: string | null; field?: string; value?: StoreDelivery }> {
  if (!(await hasStaffRole(...DELIVERY_ROLES))) return { error: "Not authorized" };
  const parsed = parseDelivery(input);
  if (!parsed.ok) return { error: "invalid", field: parsed.field };

  const supabase = await createAdminClient();
  const { error } = await supabase.from("stores").update(parsed.value).eq("id", storeId);
  if (error) return { error: error.message };

  revalidatePath("/d/merchants");
  revalidatePath("/d/merchants/verification");
  revalidatePath("/d/marketplace");
  return { error: null, value: parsed.value };
}
