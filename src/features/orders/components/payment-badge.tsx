import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui";
import type { PaymentMethod, PaymentStatus } from "../list";

const STATUS_VARIANT = { held: "warning", captured: "success", released: "default" } as const;

/** How an order is paid: Cash, or Blink Cash with its status (Reserved / Charged / Released). */
export function PaymentBadge({ method, status }: { method: PaymentMethod; status: PaymentStatus | null }) {
  const t = useTranslations("orders.payment");
  if (method === "cash") return <Badge>{t("cash")}</Badge>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Badge variant="info">{t("blink_cash")}</Badge>
      {status && <Badge variant={STATUS_VARIANT[status]}>{t(`statuses.${status}`)}</Badge>}
    </span>
  );
}
