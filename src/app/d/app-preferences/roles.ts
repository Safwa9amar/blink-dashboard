import type { StaffRole } from "@/lib/auth/access";

// App text is super_admin only (like /settings). Opening it to another role = one line in
// access.ts plus the server guard plus this list.
export const APP_PREFERENCES_ROLES: readonly StaffRole[] = ["super_admin"];
