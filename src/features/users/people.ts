// Shared by the customers, merchants and users lists: filters, row mapping from
// admin_search_people (or the plain `users` fallback) and the CSV columns. Pure.

import { CSV_BOM, toCsv, type CsvColumn } from "@/features/blink-cash/lib/csv";

export type PeopleKind = "customer" | "merchant" | "all";

export const PEOPLE_PAGE_SIZE = 50;
export const PEOPLE_EXPORT_MAX = 5000;

export interface PeopleFilters {
  q: string;
  /** Wilaya code "1".."58", "" = everywhere. */
  wilaya: string;
}
export const EMPTY_PEOPLE_FILTERS: PeopleFilters = { q: "", wilaya: "" };

export interface PersonRow {
  id: string;
  displayId: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phoneNumber: string | null;
  role: string;
  staffRole: string | null;
  gender: string | null;
  wilaya: string | null;
  createdAt: string;
}

type Raw = Record<string, unknown>;
type Params = Record<string, string | string[] | undefined> | URLSearchParams;

function first(p: Params, key: string): string {
  if (p instanceof URLSearchParams) return p.get(key) ?? "";
  const v = p[key];
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

export const cleanQ = (q: unknown): string => (typeof q === "string" ? q.trim().slice(0, 80) : "");
export const cleanWilaya = (w: unknown): string => {
  const s = typeof w === "string" ? w.trim() : "";
  return /^([1-9]|[1-4][0-9]|5[0-8])$/.test(s) ? s : "";
};

export function parsePeopleFilters(p: Params): PeopleFilters {
  return { q: cleanQ(first(p, "q")), wilaya: cleanWilaya(first(p, "wilaya")) };
}

export function peopleFiltersToQuery(f: PeopleFilters): string {
  const sp = new URLSearchParams();
  if (f.q.trim()) sp.set("q", f.q.trim());
  if (f.wilaya) sp.set("wilaya", f.wilaya);
  return sp.toString();
}

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

export function mapPersonRow(r: Raw): PersonRow {
  return {
    id: String(r.id),
    displayId: str(r.display_id),
    firstName: str(r.first_name),
    lastName: str(r.last_name),
    email: str(r.email),
    phoneNumber: str(r.phone_number),
    role: str(r.role) ?? "customer",
    staffRole: str(r.staff_role),
    gender: str(r.gender),
    wilaya: str(r.wilaya),
    createdAt: String(r.created_at ?? ""),
  };
}

/** Fallback (no RPC): a `users` row with customer_profiles / merchant_profiles embedded. */
export function mapPersonFallback(r: Raw): PersonRow {
  const one = (v: unknown) => (Array.isArray(v) ? v[0] : v) as Raw | null | undefined;
  const display =
    one(r.customer_profiles)?.customer_id ?? one(r.merchant_profiles)?.merchant_id ?? null;
  return mapPersonRow({ ...r, display_id: display });
}

export const personName = (p: Pick<PersonRow, "firstName" | "lastName">): string =>
  [p.firstName, p.lastName].filter(Boolean).join(" ") || "—";

/** Same text the CSV and the page header use, one place. */
export function peopleCsv(kind: PeopleKind, rows: PersonRow[]): { name: string; body: string } {
  const cols: CsvColumn<PersonRow>[] = [
    { header: "ID", value: (r) => r.displayId },
    { header: "Name", value: (r) => personName(r) },
    { header: "Phone", value: (r) => r.phoneNumber },
    { header: "Email", value: (r) => r.email },
    ...(kind === "all"
      ? ([
          { header: "Role", value: (r) => r.role },
          { header: "Staff role", value: (r) => r.staffRole },
        ] as CsvColumn<PersonRow>[])
      : []),
    { header: "Gender", value: (r) => r.gender },
    { header: "Wilaya", value: (r) => r.wilaya },
    { header: "Joined", value: (r) => r.createdAt },
  ];
  const stamp = new Date().toISOString().slice(0, 10);
  const base = kind === "customer" ? "customers" : kind === "merchant" ? "merchants" : "users";
  return { name: `${base}-${stamp}.csv`, body: CSV_BOM + toCsv(cols, rows) };
}
