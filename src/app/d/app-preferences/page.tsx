import { redirect } from "next/navigation";

// Translations is the first (and for now only) preference.
export default function AppPreferencesIndex() {
  redirect("/app-preferences/translations");
}
