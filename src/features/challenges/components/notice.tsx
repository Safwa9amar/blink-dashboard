import type { ReactNode } from "react";
import { DashIcon } from "@/components/ui";

export function PendingNotice({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 rounded-xl border border-warning/30 bg-warning-light px-4 py-3 text-sm text-warning" role="status">
      {children}
    </div>
  );
}

export function LoadError({ title, detail, raw }: { title: string; detail: string; raw?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 flex items-start gap-3">
      <span className="w-10 h-10 rounded-xl bg-danger-light text-danger inline-flex items-center justify-center shrink-0">
        <DashIcon name="warn" className="w-5 h-5" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold text-text">{title}</p>
        <p className="text-sm text-subtext mt-1">{detail}</p>
        {raw && <p className="text-xs text-danger font-mono mt-2 break-all" dir="ltr">{raw}</p>}
      </div>
    </div>
  );
}
