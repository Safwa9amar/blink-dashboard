import type { ReactNode } from "react";
import { Card } from "@/components/ui";

export function MigrationNotice({ text }: { text: string }) {
  return (
    <div
      className="mb-4 rounded-xl border border-warning/30 bg-warning-light px-4 py-3 text-sm text-warning"
      role="status"
    >
      {text}
    </div>
  );
}

export function LoadError({ title, error }: { title: string; error?: string }) {
  return (
    <Card>
      <p className="text-sm font-semibold text-danger">{title}</p>
      {error && <p className="mt-1 text-xs text-subtext break-words">{error}</p>}
    </Card>
  );
}

/** Shows the migration notice or the error for a failed loader, else the children. */
export function LoadGate({
  migrationPending,
  error,
  migrationText,
  errorTitle,
  children,
}: {
  migrationPending: boolean;
  error?: string;
  migrationText: string;
  errorTitle: string;
  children: ReactNode;
}) {
  if (migrationPending) return <MigrationNotice text={migrationText} />;
  if (error) return <LoadError title={errorTitle} error={error} />;
  return <>{children}</>;
}
