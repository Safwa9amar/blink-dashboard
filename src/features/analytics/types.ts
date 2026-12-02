export type RangeKey = "7d" | "8w" | "12m";
export type Granularity = "day" | "week" | "month";

export interface RangeWindow {
  key: RangeKey;
  granularity: Granularity;
  from: string;
  to: string;
}

export interface OverviewKpis {
  revenue: number;
  revenue_prev: number;
  orders: number;
  orders_prev: number;
  active_customers: number;
  active_customers_prev: number;
  no_rider_rate: number;
  no_rider_rate_prev: number;
}
export interface Bucket {
  start: string;
  merchant: number;
  shopper: number;
  courier: number;
  ride: number;
}
export interface WilayaRow {
  wilaya: string;
  orders: number;
}
export interface TopStore {
  id: string;
  name: string;
  orders: number;
  sales: number;
  rating: number | null;
}
export interface Overview {
  kpis: OverviewKpis;
  buckets: Bucket[];
  by_wilaya: WilayaRow[];
  top_stores: TopStore[];
}
export interface Cohort {
  cohort: string;
  size: number;
  months: (number | null)[];
}
export interface CustomerDay {
  day: string;
  new: number;
  returning: number;
}
export interface TopCustomer {
  id: string;
  name: string;
  orders: number;
  spent: number;
}
export interface CustomersReport {
  new: number;
  returning: number;
  orders_per_customer: number | null;
  avg_basket: number | null;
  by_day: CustomerDay[];
  top: TopCustomer[];
}
export interface StoreRow {
  id: string;
  name: string;
  city: string;
  orders: number;
  sales: number;
  rating: number | null;
  reject_rate: number;
  median_prep_min: number | null;
  out_of_stock: number;
}
export interface RiderRow {
  id: string;
  name: string;
  trips: number;
  earnings: number;
  cancel_rate: number;
  decline_count: number;
  rating: number | null;
  median_to_store_min: number | null;
}

/** What a page loader hands to its view: data, or a reason there is none. */
export interface Loaded<T> {
  data: T | null;
  migrationPending: boolean;
  error?: string;
}
