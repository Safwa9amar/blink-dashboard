"use client";

import { PublishView, type ChangesPayload } from "@/features/app-preferences";

export default function PublishClient({ data, error }: { data: ChangesPayload; error?: string }) {
  return <PublishView data={data} error={error} />;
}
