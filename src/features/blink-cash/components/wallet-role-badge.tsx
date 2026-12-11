import { Badge } from "@/components/ui";
import type { TFn } from "../types";

/** Which Blink Cash wallet a row belongs to. Rider is the default (rows from before the customer wallet carry no role). */
export function WalletRoleBadge({ t, role }: { t: TFn; role: string | null | undefined }) {
  const r = role === "customer" || role === "merchant" || role === "agent" ? role : "rider";
  return <Badge variant={r === "customer" ? "info" : r === "merchant" ? "warning" : "default"}>{t(`wallet_role.${r}`)}</Badge>;
}
