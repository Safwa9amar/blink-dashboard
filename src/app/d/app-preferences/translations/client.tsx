"use client";

import { TranslationsView, type TranslationsPayload } from "@/features/app-preferences";

export default function TranslationsClient({ data, error }: { data: TranslationsPayload; error?: string }) {
  return <TranslationsView data={data} error={error} />;
}
