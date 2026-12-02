export type PosHealth = "good" | "warning" | "inactive";

export interface PosKpis {
  stores: number;
  new_this_month: number;
  sales_today: number;
  receipts_today: number;
  tills_open: number;
  stores_open: number;
  need_help: number;
}
export interface PosStore {
  store_id: string;
  name: string;
  tills_open: number;
  sales_today: number;
  sales_7d: number;
  receipts_7d: number;
  last_sale_at: string | null;
  features: string[];
  flexy_failures: number;
  health: PosHealth;
}
export interface PosOverview {
  kpis: PosKpis;
  stores: PosStore[];
}
