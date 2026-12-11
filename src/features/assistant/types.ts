export type AssistantProvider = "openrouter" | "ollama" | "lmstudio";

export interface AssistantToolInfo {
  name: string;
  title: string;
  /** A write tool: the assistant can only propose it; the staff member confirms. */
  write?: boolean;
}

export type AssistantActionStatus = "pending" | "applying" | "applied" | "failed" | "cancelled";

/** A change the assistant proposed (a write tool's dry run), confirmed or cancelled in the chat. */
export interface AssistantAction {
  /** The tool call id. */
  id: string;
  tool: string;
  title: string;
  status: AssistantActionStatus;
  reason: string;
  destructive: boolean;
  /** Usually { current, would, side_effects }. */
  preview: Record<string, unknown>;
  result: Record<string, unknown> | null;
  error: string | null;
}

export interface AssistantConfig {
  enabled: boolean;
  provider: string;
  model: string | null;
  tools: AssistantToolInfo[];
}

export interface AssistantThread {
  id: string;
  title: string | null;
  created_at: string;
  updated_at: string;
}

export interface ToolRun {
  /** Stable id for a live tool call; absent on persisted summaries. */
  id?: string;
  name: string;
  title: string;
  status: "running" | "done" | "error";
  rowCount?: number;
}

export type PageFieldKind = "text" | "textarea" | "number" | "date" | "datetime" | "time" | "select" | "choice" | "checkbox" | "switch" | "richtext";

/** A form control on the page the staff member is looking at. */
export interface PageField {
  /** f1, f2… in page order; only valid for the snapshot it came from. */
  id: string;
  label: string;
  kind: PageFieldKind;
  /** Current value ("true" / "false" for checkbox and switch). */
  value?: string;
  /** Allowed values for select / choice. */
  options?: string[];
  required?: boolean;
  /** The card, section or modal the field sits in. */
  group?: string;
  /** A view switch (language tabs): its option decides which content the other fields show. */
  switches?: boolean;
}

export interface PageNavEntry {
  path: string;
  label: string;
}

/** What the assistant is told about the current page, sent with each message. */
export interface PageContext {
  path: string;
  title: string;
  text: string;
  fields: PageField[];
  /** Pages this staff member's role can open. */
  nav: PageNavEntry[];
}

/** Something the assistant asks the browser to do on the page (never a save). */
export type PageAction =
  | { id: string; kind: "fill"; fields: { id: string; value: string }[] }
  | { id: string; kind: "navigate"; path: string };

/** What happened when a page action ran, shown in the chat. */
export type PageNote =
  | { id: string; kind: "fill"; filled: string[]; failed: string[] }
  | { id: string; kind: "navigate"; path: string; ok: boolean };

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools: ToolRun[];
  actions: AssistantAction[];
  /** Live only: what the assistant did on the page during this answer. */
  pageNotes?: PageNote[];
  streaming?: boolean;
  /** Set on an assistant turn that failed. */
  errorCode?: AssistantErrorCode;
}

export interface PersistedMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools: { name: string; title: string; ok: boolean; row_count: number }[] | null;
  actions?: AssistantAction[] | null;
  created_at: string;
}

export type AssistantErrorCode =
  | "disabled"
  | "rate_limited"
  | "provider_error"
  | "timeout"
  | "not_found"
  | "unavailable";

export type StreamEvent =
  | { type: "tool"; id: string; name: string; title: string; status: "start" | "done" | "error"; rowCount?: number; ms?: number }
  | { type: "delta"; text: string }
  | { type: "action"; action: AssistantAction }
  | { type: "page"; action: PageAction }
  | { type: "done"; messageId: string }
  | { type: "error"; message: string; code: AssistantErrorCode };

export interface AssistantSettings {
  assistant_enabled: boolean;
  assistant_provider: AssistantProvider;
  assistant_model: string | null;
}
