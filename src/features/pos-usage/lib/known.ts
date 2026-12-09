// The feature keys and page patterns the POS reports. Copied from the POS repo (src/lib/usage/features.ts and its app routes):
// keep in step when the POS adds one. Keys that never show up in the data are listed as "never used" in the Least used view.
export const KNOWN_FEATURES = [
  "sale.cash", "sale.card", "sale.credit", "receipt.print", "sale.cancel", "sale.return", "cart.new",
  "quick_sell.palette", "quick_sell.box", "search.open", "till.scan", "carton.add", "price_level.switch",
  "weighed.by_amount", "weighed.by_quantity", "line.price_change", "line.discount", "debt.pay_at_till",
  "customer.payment", "customer.create", "product.create", "product.edit", "purchase_order.save",
  "purchase.scan_use", "supplier.payment", "expense.add", "cash_drawer.open", "cash_drawer.close",
  "till.lock", "unlock.offline_staff", "unlock.offline_owner", "invoice.create", "invoice.print",
  "numpad.use", "display.open", "backup.download", "language.switch", "theme.switch", "report.open", "report.export",
] as const;

export const KNOWN_PAGES = [
  "/", "/account", "/blink-cash", "/blink-cash/transactions", "/cash-sessions", "/customers", "/customers/[id]",
  "/customers/[id]/statement", "/debts", "/display", "/earnings", "/earnings/operations", "/expenses", "/flexy",
  "/flexy/history", "/flexy/wallet", "/home", "/income", "/inventory", "/inventory/categories", "/inventory/count",
  "/invoices", "/notifications", "/online", "/orders", "/packs", "/packs/till", "/pos", "/pricing", "/pricing/[id]",
  "/product-discovery", "/purchases", "/purchases/scan/[id]", "/repairs", "/repairs/[id]", "/repairs/[id]/print",
  "/repairs/purchases", "/repairs/stats", "/reports", "/reports/ai-history", "/reports/history", "/settings",
  "/settings/backup", "/settings/invoice", "/settings/offline", "/settings/profile", "/settings/shortcuts",
  "/settings/sync", "/settings/sync/review", "/settings/till", "/settings/users", "/stats", "/store",
  "/store/customers", "/store/riders", "/stores", "/stores/[id]", "/stores/new", "/strategy", "/suppliers",
  "/suppliers/[id]", "/suppliers/new-purchase-order", "/zakat",
] as const;

/** Locale-file key of a feature label: dots are not allowed inside next-intl keys. */
export const featureLabelKey = (key: string) => key.replace(/\./g, "_");
