import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/ui";
import { requirePathAccess } from "@/lib/auth/staff";
import { pageMeta } from "@/lib/dash-metadata";
import { TutorialsView } from "@/features/tutorials";
import { loadTutorials } from "./data";

export function generateMetadata(): Promise<Metadata> {
  return pageMeta("tutorials");
}

export default async function Page() {
  await requirePathAccess("/tutorials");
  const [t, data] = await Promise.all([getTranslations("tutorials"), loadTutorials()]);
  return (
    <div>
      <PageHeader title={t("title")} description={t("description")} />
      <TutorialsView data={data} />
    </div>
  );
}
