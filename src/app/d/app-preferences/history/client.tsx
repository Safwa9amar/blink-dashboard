"use client";

import { HistoryView, type ReleasesPayload } from "@/features/app-preferences";

export default function HistoryClient({ data, error }: { data: ReleasesPayload; error?: string }) {
  return <HistoryView data={data} error={error} />;
}
