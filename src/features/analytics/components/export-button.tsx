"use client";

import { Button } from "@/components/ui";
// The CSV builder is a pure, client-safe file (formula-injection safe). It is not on the
// blink-cash barrel, hence the direct import, the same file the Blink Cash exports use.
import { CSV_BOM, toCsv, type CsvColumn } from "@/features/blink-cash/lib/csv";

export function ExportButton<T>({
  label,
  filename,
  columns,
  rows,
}: {
  label: string;
  filename: string;
  columns: CsvColumn<T>[];
  rows: T[];
}) {
  const download = () => {
    const blob = new Blob([CSV_BOM + toCsv(columns, rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Button variant="secondary" size="md" icon="download" onClick={download} disabled={!rows.length}>
      {label}
    </Button>
  );
}
