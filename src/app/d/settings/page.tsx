import { redirect } from "next/navigation";

// Settings opens on Security.
export default function SettingsPage() {
  redirect("/settings/security");
}
