"use client";

import { useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { canAccessPath, type StaffRole } from "@/lib/auth/access";
import { CREATE_ACTIONS, resolvePath, visibleModules } from "@/lib/nav/modules";
import { collectPageContext, dashboardPath, fillPageFields, surfaceHref } from "./page-context";
import type { PageNavEntry } from "./types";
import type { PageBridge } from "./use-assistant-chat";

/**
 * Connects the assistant to the page the staff member is on: what to tell it
 * about the page, and how to carry out what it asks the browser to do (fill
 * fields, open a page the role can access). Also names the page for the panel.
 */
export function usePageBridge(staffRole: StaffRole): { bridge: PageBridge; pageLabel: string } {
  const pathname = usePathname();
  const router = useRouter();
  const ts = useTranslations("sidebar");
  const tc = useTranslations("shell.create");

  const nav = useMemo<PageNavEntry[]>(() => {
    const pages = visibleModules(staffRole).flatMap((m) => m.pages.map((p) => ({ path: p.href, label: ts(p.key as never) })));
    const create = CREATE_ACTIONS.filter((a) => canAccessPath(staffRole, a.href)).map((a) => ({
      path: a.href,
      label: `${tc("button")}: ${tc(a.key as never)}`,
    }));
    return [...pages, ...create];
  }, [staffRole, ts, tc]);

  const bridge = useMemo<PageBridge>(
    () => ({
      snapshot: () => {
        try {
          return collectPageContext(nav);
        } catch {
          return null; // never block a message on the page reader
        }
      },
      run: async (action) => {
        if (action.kind === "fill") return { id: action.id, kind: "fill", ...(await fillPageFields(action.fields)) };
        const path = action.path.split("?")[0];
        const ok = canAccessPath(staffRole, path);
        if (ok) router.push(surfaceHref(action.path, window.location.pathname));
        return { id: action.id, kind: "navigate", path: action.path, ok };
      },
    }),
    [nav, staffRole, router]
  );

  const resolved = resolvePath(dashboardPath(pathname));
  // A page the menu doesn't name still gets a label (its path), so the on/off switch is always there.
  return { bridge, pageLabel: resolved ? ts(resolved.page.key as never) : dashboardPath(pathname) };
}
