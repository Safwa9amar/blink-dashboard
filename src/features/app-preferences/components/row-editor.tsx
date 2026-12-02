"use client";

import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui";
import { APP_LANGS, type TranslationRow } from "../types";
import { LangEditor } from "./lang-editor";
import { RowBadges } from "./status-badges";

/** Four fields side by side for one key. */
export function RowEditor({ row, onRow, onClose }: { row: TranslationRow; onRow: (row: TranslationRow) => void; onClose: () => void }) {
  const t = useTranslations("appPreferences");
  return (
    <Modal open onClose={onClose} title={t("editor.title")} widthClassName="max-w-6xl">
      <div className="max-h-[75vh] overflow-y-auto pe-1">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <code dir="ltr" className="text-[13px] text-text bg-muted rounded px-2 py-1 break-all">
            {row.key}
          </code>
          <RowBadges row={row} />
        </div>
        {row.removed && <p className="mb-3 rounded-lg bg-warning-light px-3 py-2 text-[13px] text-text">{t("editor.removed_note")}</p>}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {APP_LANGS.map((lang) => (
            <LangEditor key={lang} row={row} lang={lang} onRow={onRow} />
          ))}
        </div>
      </div>
    </Modal>
  );
}
