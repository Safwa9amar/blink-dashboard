// Page awareness for the assistant: reads the page the staff member is on (path,
// visible text, form fields) so it can be sent with a chat message, and types
// values the assistant chose into those fields. Generic on purpose: it works on
// the DOM of any dashboard page, so pages need no assistant code of their own.
//
// It only ever sets field values. It never clicks a submit button or any other
// action: saving stays with the staff member.
import type { PageAction, PageContext, PageField, PageFieldKind, PageNavEntry } from "./types";

export const MAX_FIELDS = 80;
export const MAX_TEXT = 3000;
const MAX_VALUE = 300;
const MAX_OPTIONS = 40;

const SKIP_INPUT_TYPES = new Set(["hidden", "file", "password", "submit", "button", "image", "reset", "range", "color"]);
const INPUT_KINDS: Record<string, PageFieldKind> = {
  number: "number",
  date: "date",
  "datetime-local": "datetime",
  time: "time",
  checkbox: "checkbox",
};

export const squash = (s: string | null | undefined): string => (s ?? "").replace(/\s+/g, " ").trim();
const cut = (s: string, max: number) => (s.length > max ? s.slice(0, max) : s);

/** The dashboard path without the dev-only /d prefix. */
export function dashboardPath(pathname: string): string {
  if (pathname === "/d") return "/";
  return pathname.startsWith("/d/") ? pathname.slice(2) : pathname || "/";
}

/** A dashboard path as a URL for the surface we are on (/d/… in dev without the subdomain). */
export function surfaceHref(path: string, currentPathname: string): string {
  const onD = currentPathname === "/d" || currentPathname.startsWith("/d/");
  return onD ? `/d${path === "/" ? "" : path}` : path;
}

// ─── Reading the page ───────────────────────────────────────────────────────

type Control = { el: HTMLElement; kind: PageFieldKind; radios?: HTMLElement[] };

const visible = (el: Element) => el.getClientRects().length > 0;

// The rich text editor (Tiptap): its editable element carries the editor instance.
const RICH = '.ProseMirror[contenteditable="true"]';
interface RichEditorApi {
  getText: () => string;
  commands: { setContent: (html: string, options?: { emitUpdate?: boolean }) => boolean };
}
const richEditorOf = (el: Element): RichEditorApi | null => {
  const ed = (el as Element & { editor?: RichEditorApi }).editor;
  return ed && typeof ed.getText === "function" && typeof ed.commands?.setContent === "function" ? ed : null;
};

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * What the assistant wrote, as HTML the editor can take: its HTML without
 * images, scripts or handlers (the server strips them too; the editor's schema
 * drops anything else it doesn't know), or plain text as paragraphs.
 */
export function toEditorHtml(value: string): string {
  const safe = value
    .replace(/<(script|style|iframe|object|embed|svg)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<\/?(script|style|iframe|object|embed|svg|img|video|audio|source|link|meta|form|input|button)\b[^>]*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["']?)\s*(javascript|data|vbscript):[^"'\s>]*\2/gi, "");
  if (/<\/?(p|h[1-6]|ul|ol|li|blockquote|strong|b|em|i|u|s|br|a)\b/i.test(safe)) return safe.trim();
  return safe
    .split(/\n\s*\n/)
    .map((para) => para.trim())
    .filter(Boolean)
    .map((para) => `<p>${escapeHtml(para).replace(/\n/g, "<br>")}</p>`)
    .join("");
}
const pageRoot = (): HTMLElement | null => document.querySelector("main");

/** Text of `node` without the text of any form control inside it. */
function textWithoutControls(node: Element): string {
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let out = "";
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.parentElement?.closest("select, textarea, button, input, [role=radiogroup]")) continue;
    out += ` ${n.nodeValue ?? ""}`;
  }
  return squash(out);
}

/** A <label>'s own words, with any hint inside it (FormRow's lighter span) in brackets. */
function labelText(label: Element): string {
  const own = squash(
    Array.from(label.childNodes)
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.nodeValue ?? "")
      .join(" ")
  );
  const all = textWithoutControls(label);
  if (!own || own === all) return all;
  const hint = squash(all.replace(own, ""));
  return hint ? `${own} (${hint})` : own;
}

/** The short name shown to the staff member: the label without its hint. */
export const shortLabel = (label: string): string => label.replace(/\s*\(.*\)$/, "") || label;

function labelOf(el: HTMLElement): string {
  if (el.matches(RICH)) {
    // The editor has no label of its own; its placeholder becomes the hint.
    const hint = squash(el.getAttribute("aria-label"));
    return hint && hint !== "Text" ? `Body text (${hint})` : "Body text";
  }
  const aria = squash(el.getAttribute("aria-label"));
  if (aria) return aria;
  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const t = squash(labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" "));
    if (t) return t;
  }
  if (el.id) {
    const forLabel = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    if (forLabel) return labelText(forLabel);
  }
  const wrapping = el.closest("label");
  if (wrapping) {
    const t = textWithoutControls(wrapping);
    if (t) return t;
  }
  // FormRow: <div><label>…</label>{control}</div>, possibly a few wrappers deep.
  let node: HTMLElement | null = el.parentElement;
  for (let depth = 0; node && depth < 4 && node.tagName !== "MAIN"; depth++, node = node.parentElement) {
    const direct = Array.from(node.children).find((c) => c.tagName === "LABEL" && !c.contains(el));
    if (direct) {
      const t = labelText(direct);
      if (t) return t;
    }
  }
  return squash(el.getAttribute("placeholder")) || squash(el.getAttribute("name")) || squash(el.getAttribute("title"));
}

/** The nearest heading above the field: its card, section or modal title. */
function groupOf(el: HTMLElement, root: HTMLElement): string {
  for (let node = el.parentElement; node && node !== root.parentElement; node = node.parentElement) {
    const h = node.querySelector("h2, h3, h4, legend");
    if (h && !h.contains(el) && h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) return squash(h.textContent);
  }
  return "";
}

function findControls(root: HTMLElement): Control[] {
  const out: Control[] = [];
  const radioGroups = new Set<string>();
  const nodes = root.querySelectorAll<HTMLElement>(`input, textarea, select, [role=switch], [role=radiogroup], ${RICH}`);
  for (const el of nodes) {
    if (out.length >= MAX_FIELDS) break;
    if (el.closest("[data-assistant-ignore]")) continue;
    if ((el as HTMLInputElement).disabled || el.getAttribute("aria-disabled") === "true") continue;

    if (el.matches(RICH)) {
      if (visible(el) && richEditorOf(el)) out.push({ el, kind: "richtext" });
      continue;
    }
    if (el instanceof HTMLInputElement) {
      if (SKIP_INPUT_TYPES.has(el.type) || el.readOnly) continue;
      if (el.type === "radio") {
        // Native radios: one choice per name.
        if (!el.name || radioGroups.has(el.name)) continue;
        radioGroups.add(el.name);
        const radios = Array.from(root.querySelectorAll<HTMLInputElement>(`input[type=radio][name="${CSS.escape(el.name)}"]`)).filter(
          (r) => !r.disabled && visible(r.closest("label") ?? r)
        );
        if (radios.length > 1) out.push({ el, kind: "choice", radios });
        continue;
      }
      // A checkbox is often visually hidden behind a styled label.
      if (!visible(el) && !(el.type === "checkbox" && el.closest("label") && visible(el.closest("label")!))) continue;
      out.push({ el, kind: INPUT_KINDS[el.type] ?? "text" });
    } else if (el instanceof HTMLTextAreaElement) {
      if (el.readOnly || !visible(el)) continue;
      out.push({ el, kind: "textarea" });
    } else if (el instanceof HTMLSelectElement) {
      if (!visible(el)) continue;
      out.push({ el, kind: "select" });
    } else if (el.getAttribute("role") === "switch") {
      if (!visible(el)) continue;
      out.push({ el, kind: "switch" });
    } else {
      const radios = Array.from(el.querySelectorAll<HTMLElement>("[role=radio]")).filter((r) => !(r as HTMLButtonElement).disabled);
      if (radios.length > 1 && visible(el)) out.push({ el, kind: "choice", radios });
    }
  }
  return out;
}

const radioLabel = (r: HTMLElement) =>
  r instanceof HTMLInputElement ? labelOf(r) || r.value : squash(r.getAttribute("aria-label")) || squash(r.textContent);
const radioOn = (r: HTMLElement) => (r instanceof HTMLInputElement ? r.checked : r.getAttribute("aria-checked") === "true");

function describe(c: Control, root: HTMLElement): Omit<PageField, "id"> {
  const { el, kind } = c;
  let value = "";
  let options: string[] | undefined;
  if (kind === "choice") {
    options = (c.radios ?? []).map(radioLabel).filter(Boolean).slice(0, MAX_OPTIONS);
    const on = (c.radios ?? []).find(radioOn);
    value = on ? radioLabel(on) : "";
  } else if (el instanceof HTMLSelectElement) {
    options = Array.from(el.options)
      .filter((o) => !o.disabled && squash(o.text))
      .map((o) => squash(o.text))
      .slice(0, MAX_OPTIONS);
    value = squash(el.selectedOptions[0]?.text);
  } else if (kind === "richtext") {
    value = richEditorOf(el)?.getText() ?? "";
  } else if (kind === "checkbox") {
    value = String((el as HTMLInputElement).checked);
  } else if (kind === "switch") {
    value = String(el.getAttribute("aria-checked") === "true");
  } else {
    value = (el as HTMLInputElement | HTMLTextAreaElement).value ?? "";
  }
  // A native radio group is named by its fieldset / row, not by its first option.
  const label = kind === "choice" && el instanceof HTMLInputElement ? squash(el.closest("fieldset")?.querySelector("legend")?.textContent) || el.name : labelOf(el);
  const group = groupOf(el, root);
  const required = (el as HTMLInputElement).required === true || el.getAttribute("aria-required") === "true";
  return {
    label: cut(label, 120),
    kind,
    ...(value ? { value: cut(squash(value), MAX_VALUE) } : {}),
    ...(options?.length ? { options: options.map((o) => cut(o, 80)) } : {}),
    ...(required ? { required: true } : {}),
    ...(group && group !== label ? { group: cut(group, 80) } : {}),
    ...(el.hasAttribute("data-assistant-switch") ? { switches: true } : {}),
  };
}

const signature = (f: Omit<PageField, "id">) => `${f.kind}|${f.label}|${f.group ?? ""}`;

interface Snapshot {
  path: string;
  /** Field id → its element and a signature to find it again after a re-render. */
  fields: Map<string, { el: HTMLElement; sig: string; nth: number; label: string }>;
}
let last: Snapshot | null = null;

/** Reads the current page. Also remembers which element each field id stands for. */
export function collectPageContext(nav: readonly PageNavEntry[]): PageContext {
  const path = dashboardPath(window.location.pathname) + window.location.search;
  const root = pageRoot();
  const fields: PageField[] = [];
  const map: Snapshot["fields"] = new Map();
  if (root) {
    const seen = new Map<string, number>();
    findControls(root).forEach((c, i) => {
      const d = describe(c, root);
      const id = `f${i + 1}`;
      const sig = signature(d);
      const nth = seen.get(sig) ?? 0;
      seen.set(sig, nth + 1);
      fields.push({ id, ...d });
      map.set(id, { el: c.el, sig, nth, label: shortLabel(d.label) || id });
    });
  }
  last = { path, fields: map };
  return {
    path: cut(path, 300),
    title: cut(squash(document.title), 200),
    text: cut(squash(root?.innerText), MAX_TEXT),
    fields,
    nav: nav.slice(0, 120),
  };
}

// ─── Acting on the page ─────────────────────────────────────────────────────

export interface FillOutcome {
  filled: string[];
  failed: string[];
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));

/** Sets a value the way typing does, so React (controlled or react-hook-form) sees it. */
function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  el.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
}

/** The element behind a field id, found again by label when React replaced it. */
function resolve(id: string): { el: HTMLElement; radios?: HTMLElement[]; kind: PageFieldKind } | null {
  const entry = last?.fields.get(id);
  const root = pageRoot();
  if (!entry || !root) return null;
  const seen = new Map<string, number>();
  for (const c of findControls(root)) {
    const sig = signature(describe(c, root));
    const nth = seen.get(sig) ?? 0;
    seen.set(sig, nth + 1);
    if (c.el === entry.el || (!entry.el.isConnected && sig === entry.sig && nth === entry.nth)) return c;
  }
  return null;
}

function applyOne(target: NonNullable<ReturnType<typeof resolve>>, value: string): boolean {
  const { el, kind } = target;
  if (kind === "richtext") {
    const editor = richEditorOf(el);
    const html = toEditorHtml(value);
    if (!editor || !html) return false;
    // emitUpdate: the form hears the change exactly as if it had been typed.
    return editor.commands.setContent(html, { emitUpdate: true });
  }
  if (kind === "choice") {
    const want = value.trim().toLowerCase();
    const radio = (target.radios ?? []).find((r) => radioLabel(r).toLowerCase() === want);
    if (!radio) return false;
    if (!radioOn(radio)) radio.click();
    return true;
  }
  if (kind === "checkbox" || kind === "switch") {
    const on = kind === "checkbox" ? (el as HTMLInputElement).checked : el.getAttribute("aria-checked") === "true";
    if (on !== (value === "true")) el.click();
    return true;
  }
  if (el instanceof HTMLSelectElement) {
    const want = value.trim().toLowerCase();
    const opt = Array.from(el.options).find((o) => !o.disabled && squash(o.text).toLowerCase() === want);
    if (!opt) return false;
    setNativeValue(el, opt.value);
    return true;
  }
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    setNativeValue(el, value);
    // A number / date input silently drops a value it cannot hold.
    return el.value !== "" || value === "";
  }
  return false;
}

function flash(el: HTMLElement) {
  const prev = { outline: el.style.outline, offset: el.style.outlineOffset };
  el.style.outline = "2px solid var(--primary)";
  el.style.outlineOffset = "2px";
  setTimeout(() => {
    el.style.outline = prev.outline;
    el.style.outlineOffset = prev.offset;
  }, 2500);
}

/**
 * Types the assistant's values into the page. Refuses when the staff member has
 * moved to another page since the snapshot. One field at a time, because a
 * choice can show or replace the fields after it.
 */
export async function fillPageFields(fields: { id: string; value: string }[]): Promise<FillOutcome> {
  const out: FillOutcome = { filled: [], failed: [] };
  const here = dashboardPath(window.location.pathname) + window.location.search;
  if (!last || last.path !== here) return { filled: [], failed: fields.map((f) => last?.fields.get(f.id)?.label ?? f.id) };
  let scrolled = false;
  for (const f of fields) {
    const label = last.fields.get(f.id)?.label ?? f.id;
    // After a view switch (language tab) a field can be remounted a moment later
    // (the rich editor is): give it a short while to come back.
    let target = resolve(f.id);
    for (let tries = 0; !target && last.fields.has(f.id) && tries < 30; tries++) {
      await new Promise((r) => setTimeout(r, 50));
      target = resolve(f.id);
    }
    let ok = false;
    try {
      ok = !!target && applyOne(target, f.value);
    } catch {
      ok = false;
    }
    if (ok && target) {
      out.filled.push(label);
      if (!scrolled) {
        target.el.scrollIntoView({ block: "center", behavior: "smooth" });
        scrolled = true;
      }
      flash(target.kind === "richtext" ? (target.el.parentElement?.parentElement?.parentElement ?? target.el) : target.el);
      await nextFrame();
    } else out.failed.push(label);
  }
  return out;
}

/** Narrowing helper for an SSE `page` event body; null when malformed. */
export function toPageAction(o: unknown): PageAction | null {
  if (!o || typeof o !== "object") return null;
  const r = o as Record<string, unknown>;
  if (typeof r.id !== "string") return null;
  if (r.kind === "navigate" && typeof r.path === "string" && r.path.startsWith("/") && !r.path.startsWith("//")) {
    return { id: r.id, kind: "navigate", path: r.path };
  }
  if (r.kind === "fill" && Array.isArray(r.fields)) {
    const fields = r.fields.flatMap((f) => {
      const x = f as Record<string, unknown> | null;
      return x && typeof x.id === "string" && typeof x.value === "string" ? [{ id: x.id, value: x.value }] : [];
    });
    return fields.length ? { id: r.id, kind: "fill", fields } : null;
  }
  return null;
}
