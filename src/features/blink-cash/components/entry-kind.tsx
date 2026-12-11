import Link from "next/link";
import { Badge } from "@/components/ui";
import { entryOrderId, isEntryKind } from "../lib/statement";
import type { TFn } from "../types";

/** A wallet entry's kind as a badge; an order payment / earning links to its order (ref_type `order`, ref_id = order id). */
export function EntryKind({ t, entry }: { t: TFn; entry: { kind: string; ref_type?: string | null; ref_id?: string | null } }) {
  const label = isEntryKind(entry.kind) ? t(`entry_kind.${entry.kind}`) : entry.kind;
  const orderId = entryOrderId(entry);
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge variant={entry.kind === "order_payment" || entry.kind === "order_earning" ? "info" : "default"}>{label}</Badge>
      {orderId && (
        <Link href={`/orders/${orderId}`} className="font-mono text-xs text-primary hover:underline" dir="ltr">
          {t("entry_kind.view_order")}
        </Link>
      )}
    </span>
  );
}
