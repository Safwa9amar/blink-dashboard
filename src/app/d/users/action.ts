"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getStaffActor, hasStaffRole } from "@/lib/auth/staff";
import { revalidatePath } from "next/cache";
import { profilePatch, type PeopleFilters } from "@/features/users";
import { exportPeople, queryPeople, sanitizeFilters, type PeoplePage } from "./people-queries";

// `users` RLS scopes every read and write to the caller's own row, so the list and
// the mutations use the service-role client behind a staff-role check. `users` has
// no `is_active` column (the old toggle wrote a column that does not exist), so
// there is no activate / deactivate here.

const PATH = "/users";
const NO_ACCESS: PeoplePage = { rows: [], total: 0, migrationPending: false, error: "forbidden" };

export async function searchUsers(input: Partial<PeopleFilters> & { offset?: number }): Promise<PeoplePage> {
  if (!(await getStaffActor(PATH))) return NO_ACCESS;
  return queryPeople("all", sanitizeFilters(input), input.offset ?? 0);
}

export async function exportUsers(input: Partial<PeopleFilters>) {
  if (!(await getStaffActor(PATH))) return { error: "forbidden" };
  return exportPeople("all", sanitizeFilters(input));
}

export async function updateUser(
  userId: string,
  data: {
    first_name?: string;
    last_name?: string;
    email?: string;
    role?: string;
  }
) {
  if (!(await hasStaffRole("super_admin", "ops_admin"))) {
    return { error: "Not authorized" };
  }

  const patch = profilePatch(data, { role: true });
  if (!patch) return { error: "Invalid data" };

  const supabase = await createAdminClient();

  // Staff accounts are managed on /access only.
  const { data: rows, error } = await supabase
    .from("users")
    .update(patch)
    .eq("id", userId)
    .is("staff_role", null)
    .select("id");

  if (error) {
    return { error: error.message };
  }
  if (!rows?.length) return { error: "Not found, or a staff account (managed on the Access page)" };

  revalidatePath("/d/users");
  return { error: null };
}

export async function createUser(data: {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone_number: string;
  role: string;
}) {
  if (!(await hasStaffRole("super_admin", "ops_admin"))) {
    return { error: "Not authorized" };
  }

  const patch = profilePatch(data, { role: true });
  if (!patch?.role || typeof data.phone_number !== "string" || !data.phone_number.trim()) return { error: "Invalid data" };

  const supabase = await createAdminClient();

  const { error } = await supabase.from("users").insert({ ...patch, phone_number: data.phone_number.trim() });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/d/users");
  return { error: null };
}

export async function deleteUser(userId: string) {
  // Deletion is destructive — reserve it for super_admin even though ops_admin can edit.
  if (!(await hasStaffRole("super_admin"))) {
    return { error: "Not authorized" };
  }

  const supabase = await createAdminClient();

  const { data: rows, error } = await supabase
    .from("users")
    .delete()
    .eq("id", userId)
    .is("staff_role", null)
    .select("id");

  if (error) {
    return { error: error.message };
  }
  if (!rows?.length) return { error: "Not found, or a staff account (managed on the Access page)" };

  revalidatePath("/d/users");
  return { error: null };
}
