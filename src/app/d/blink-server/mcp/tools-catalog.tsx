"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge, Card, DashIcon, SearchBox, Segmented, Toggle } from "@/components/ui";
import {
  MCP_TOOL_GROUPS,
  filterTools,
  groupTools,
  type McpCatalog,
  type McpTool,
  type McpToolKind,
} from "./shared";

const KNOWN_GROUPS = new Set<string>(MCP_TOOL_GROUPS);
const KNOWN_ROLES = new Set(["super_admin", "ops_admin", "finance_admin", "support_admin", "commerce_admin", "hr_admin"]);

function KindBadge({ tool }: { tool: McpTool }) {
  const t = useTranslations("blink_server.mcp");
  if (!tool.write) return <Badge variant="success">{t("kind_read")}</Badge>;
  return tool.write.destructive ? (
    <Badge variant="danger">{t("kind_destructive")}</Badge>
  ) : (
    <Badge variant="warning">{t("kind_write")}</Badge>
  );
}

function ToolRow({ tool }: { tool: McpTool }) {
  const t = useTranslations("blink_server.mcp");
  const tr = useTranslations("shell.staff_menu.roles");
  const roleLabel = (r: string) => (KNOWN_ROLES.has(r) ? tr(r as "super_admin") : r);
  const roles = tool.roles ? ["super_admin", ...tool.roles.filter((r) => r !== "super_admin")] : null;

  return (
    <details className="group border-b border-border last:border-b-0">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-1 py-2.5 hover:bg-muted/60 [&::-webkit-details-marker]:hidden">
        <DashIcon
          name="chevron-right"
          className="h-3.5 w-3.5 shrink-0 text-subtext transition-transform group-open:rotate-90 rtl:-scale-x-100"
        />
        <div className="min-w-0 flex-1">
          <div dir="ltr" lang="en" className="truncate text-start text-[13px] font-medium text-text">
            {tool.title}
          </div>
          <div dir="ltr" className="truncate text-start font-mono text-[11.5px] text-subtext">
            {tool.name}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {!tool.allowed && <Badge>{t("not_your_role")}</Badge>}
          <KindBadge tool={tool} />
        </div>
      </summary>

      <div className="space-y-3 pb-4 ps-7 pe-1">
        <p dir="ltr" lang="en" className="text-start text-[13px] leading-relaxed text-subtext">
          {tool.description}
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-text">{t("who_can_use")}</span>
          {roles ? (
            roles.map((r) => (
              <Badge key={r} variant={r === "super_admin" ? "primary" : "info"}>
                {roleLabel(r)}
              </Badge>
            ))
          ) : (
            <Badge variant="info">{t("roles_all")}</Badge>
          )}
          {tool.write?.idempotent && <Badge>{t("idempotent")}</Badge>}
        </div>

        {tool.write && (
          <p className="rounded-lg border border-warning/30 bg-warning-light px-3 py-2 text-[12.5px] text-warning">
            {t("write_note")}
          </p>
        )}

        {tool.params.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-[12.5px]">
              <thead className="bg-muted text-subtext">
                <tr>
                  <th className="px-3 py-1.5 text-start font-semibold">{t("param_name")}</th>
                  <th className="px-3 py-1.5 text-start font-semibold">{t("param_type")}</th>
                  <th className="px-3 py-1.5 text-start font-semibold">{t("param_description")}</th>
                </tr>
              </thead>
              <tbody>
                {tool.params.map((p) => (
                  <tr key={p.name} className="border-t border-border align-top">
                    <td className="px-3 py-1.5">
                      <span dir="ltr" className="font-mono text-text">
                        {p.name}
                      </span>
                      {p.required && <span className="ms-1 text-danger" title={t("param_required")}>*</span>}
                    </td>
                    <td dir="ltr" className="px-3 py-1.5 text-start font-mono text-subtext">
                      {p.enum?.length ? p.enum.join(" | ") : p.type}
                    </td>
                    <td dir="ltr" lang="en" className="px-3 py-1.5 text-start text-subtext">
                      {p.description ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="border-t border-border px-3 py-1.5 text-[11.5px] text-subtext">
              <span className="text-danger">*</span> {t("param_required")}
            </p>
          </div>
        ) : (
          <p className="text-[12.5px] text-subtext">{t("no_params")}</p>
        )}
      </div>
    </details>
  );
}

export default function ToolsCatalog({ catalog }: { catalog: McpCatalog | null }) {
  const t = useTranslations("blink_server.mcp");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<McpToolKind>("all");
  const restricted = !!catalog?.tools.some((tool) => !tool.allowed);
  const [mineOnly, setMineOnly] = useState(true);

  const tools = useMemo(() => catalog?.tools ?? [], [catalog]);
  const shown = useMemo(
    () => filterTools(tools, { query, kind, mineOnly: restricted && mineOnly }),
    [tools, query, kind, mineOnly, restricted]
  );
  const groups = useMemo(() => groupTools(shown, catalog?.groups ?? MCP_TOOL_GROUPS), [shown, catalog]);

  if (!catalog) {
    return (
      <Card title={t("tools_title")}>
        <p className="text-[13px] text-subtext">{t("tools_unavailable")}</p>
      </Card>
    );
  }

  const mine = restricted && mineOnly ? tools.filter((tool) => tool.allowed) : tools;
  const writes = mine.filter((tool) => tool.write).length;
  const groupLabel = (g: string) => (KNOWN_GROUPS.has(g) ? t(`group_${g}` as "group_core") : g);

  return (
    <Card
      title={t("tools_title")}
      description={t("tools_desc", { total: mine.length, reads: mine.length - writes, writes })}
    >
      {!catalog.writes_enabled && (
        <div className="mb-3 rounded-xl border border-warning/30 bg-warning-light px-4 py-3 text-[13px] text-warning">
          {t("writes_off")}
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <SearchBox placeholder={t("tools_search")} value={query} onChange={setQuery} />
        <Segmented<McpToolKind>
          options={[
            ["all", t("kind_all")],
            ["read", t("kind_read")],
            ["write", t("kind_write")],
          ]}
          value={kind}
          onChange={setKind}
        />
        {restricted && (
          <label className="flex items-center gap-2 text-xs font-semibold text-text">
            <Toggle on={mineOnly} onClick={() => setMineOnly((v) => !v)} label={t("only_mine")} />
            {t("only_mine")}
          </label>
        )}
      </div>

      {groups.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-subtext">{t("no_tools")}</p>
      ) : (
        <div className="space-y-4">
          {groups.map(({ group, tools: list }) => (
            <section key={group}>
              <h3 className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-subtext rtl:tracking-normal">
                {groupLabel(group)}
                <span className="rounded-full bg-muted px-1.5 py-px text-[11px] font-semibold normal-case tracking-normal">
                  {list.length}
                </span>
              </h3>
              <div className="rounded-xl border border-border px-2">
                {list.map((tool) => (
                  <ToolRow key={tool.name} tool={tool} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </Card>
  );
}
