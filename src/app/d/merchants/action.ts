"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getStaffActor, hasStaffRole } from "@/lib/auth/staff";
import { revalidatePath } from "next/cache";
import { profilePatch, type PeopleFilters } from "@/features/users";
import { exportPeople, queryPeople, sanitizeFilters, type PeoplePage } from "../users/people-queries";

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
