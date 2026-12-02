import { redirect } from "next/navigation";
import { requirePathAccess } from "@/lib/auth/staff";

export default async function Page() {
  await requirePathAccess("/challenges");
  redirect("/challenges/rider-challenges");
}
