import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { PageHeader, SubNav } from "@/components/ui";
import { requirePathAccess } from "@/lib/auth/staff";
import { getChanges } from "./data";

// App preferences: Translations · Publish · History (routed sub-pages).
export default async function AppPreferencesLayout({ children }: { children: ReactNode }) {
  await requirePathAccess("/app-preferences");
  const t = await getTranslations("appPreferences");
  const changes = await getChanges();
  const pending = changes.error ? undefined : changes.data.changes.length;
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <SubNav
        items={[
          { href: "/app-preferences/translations", label: t("tabs.translations"), icon: "doc" },
          { href: "/app-preferences/publish", label: t("tabs.publish"), icon: "send", count: pending ? String(pending) : undefined },
          { href: "/app-preferences/history", label: t("tabs.history"), icon: "clock" },
        ]}
      />
      <div className="mt-4">{children}</div>
    </>
  );
}
