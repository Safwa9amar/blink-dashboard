import { CSV_BOM, toCsv, type CsvColumn } from "@/features/blink-cash/lib/csv";
import type { ProductRow, StoreRow } from "./rows";

// CSV exports of the filtered Marketplace lists. Cells go through blink-cash's
// csv.ts, which neutralises spreadsheet formulas in staff-visible text.

export const EXPORT_MAX_ROWS = 5000;

const dateStamp = () => new Date().toISOString().slice(0, 10);

export function storesCsv(rows: StoreRow[]): { name: string; body: string } {
  const cols: CsvColumn<StoreRow>[] = [
    { header: "Store", value: (r) => r.name },
    { header: "Owner", value: (r) => r.ownerName },
    { header: "Phone", value: (r) => r.ownerPhone },
    { header: "City", value: (r) => r.city },
    { header: "Category", value: (r) => r.category },
    { header: "Products", value: (r) => r.products },
    { header: "Out of stock", value: (r) => r.outOfStock },
    { header: "Orders 30d", value: (r) => r.orders30d },
    { header: "Sales 30d (Da)", value: (r) => r.sales30d },
    { header: "Rating", value: (r) => r.rating },
    { header: "Status", value: (r) => r.status },
    { header: "Open", value: (r) => r.isOpen },
    { header: "Visibility", value: (r) => r.visibility },
  ];
  return { name: `marketplace-stores-${dateStamp()}.csv`, body: CSV_BOM + toCsv(cols, rows) };
}

export function productsCsv(rows: ProductRow[]): { name: string; body: string } {
  const cols: CsvColumn<ProductRow>[] = [
    { header: "Product", value: (r) => r.title },
    { header: "Store", value: (r) => r.storeName },
    { header: "Price (Da)", value: (r) => r.price },
    { header: "Blink price (Da)", value: (r) => r.blinkPrice },
    { header: "Stock", value: (r) => r.stock },
    { header: "Sold by", value: (r) => r.soldBy },
    { header: "Review", value: (r) => r.reviewStatus },
  ];
  return { name: `marketplace-products-${dateStamp()}.csv`, body: CSV_BOM + toCsv(cols, rows) };
}

/** Browser download of a CSV string (client only). */
export function downloadCsv(file: { name: string; body: string }) {
  const url = URL.createObjectURL(new Blob([file.body], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
