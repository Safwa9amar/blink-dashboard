"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { hasStaffRole } from "@/lib/auth/staff";
import { revalidatePath } from "next/cache";
import { profilePatch } from "@/features/users";

// Mutations run through the service-role client (past RLS) and are gated by
// hasStaffRole. Every write is constrained to `role='agent'`.

export async function updateAgent(
  agentId: string,
  data: {
    first_name?: string;
    last_name?: string;
    email?: string;
    wilaya?: string;
  }
) {
  if (!(await hasStaffRole("super_admin", "ops_admin", "hr_admin"))) {
    return { error: "Not authorized" };
  }

  const patch = profilePatch(data);
  if (!patch) return { error: "Invalid data" };

  const supabase = await createAdminClient();

  // Staff accounts are managed on /access only.
  const { data: rows, error } = await supabase
    .from("users")
    .update(patch)
    .eq("id", agentId)
    .eq("role", "agent")
    .is("staff_role", null)
    .select("id");

  if (error) {
    return { error: error.message };
  }
  if (!rows?.length) return { error: "Not found, or a staff account (managed on the Access page)" };

  revalidatePath("/d/agents");
  return { error: null };
}

export async function deleteAgent(agentId: string) {
  // Deletion is destructive — reserve it for super_admin even though others can edit.
  if (!(await hasStaffRole("super_admin"))) {
    return { error: "Not authorized" };
  }

  const supabase = await createAdminClient();

  const { data: rows, error } = await supabase
    .from("users")
    .delete()
    .eq("id", agentId)
    .eq("role", "agent")
    .is("staff_role", null)
    .select("id");

  if (error) {
    return { error: error.message };
  }
  if (!rows?.length) return { error: "Not found, or a staff account (managed on the Access page)" };

  revalidatePath("/d/agents");
  return { error: null };
}
