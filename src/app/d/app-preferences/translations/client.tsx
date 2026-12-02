"use client";

import { TranslationsView, type ListState, type TranslationsPayload } from "@/features/app-preferences";

export default function TranslationsClient({ initial, data, error }: { initial: ListState; data: TranslationsPayload; error?: string }) {
  return <TranslationsView initial={initial} data={data} error={error} />;
}
