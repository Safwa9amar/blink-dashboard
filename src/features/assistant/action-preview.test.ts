import { describe, expect, it } from "vitest";
import { formatValue, previewSections, toRows } from "./action-preview";
import { toAssistantAction, toStreamEvent } from "./sse";
import { upsertAction } from "./use-assistant-chat";
import type { AssistantAction, ChatMessage } from "./types";

describe("action preview", () => {
  it("formats values compactly", () => {
    expect(formatValue(null)).toBe("—");
    expect(formatValue(1250)).toBe("1250");
    expect(formatValue(true)).toBe("true");
    expect(formatValue(["a", "b"])).toBe('["a","b"]');
    expect(formatValue("x".repeat(500)).length).toBe(160);
  });
  it("flattens one level of small objects", () => {
    expect(toRows({ status: "pending", store: { name: "Hydra", id: 1 } })).toEqual([
      { key: "status", value: "pending" },
      { key: "store.name", value: "Hydra" },
      { key: "store.id", value: "1" },
    ]);
  });
  it("splits current / would / side_effects / other", () => {
    const s = previewSections({ current: { price: 980 }, would: { price: 1250 }, side_effects: ["notifies the store owner"], changes_digest: "abc" });
    expect(s.current).toEqual([{ key: "price", value: "980" }]);
    expect(s.would).toEqual([{ key: "price", value: "1250" }]);
    expect(s.effects).toEqual(["notifies the store owner"]);
    expect(s.other).toEqual([{ key: "changes_digest", value: "abc" }]);
    expect(previewSections({}).other).toEqual([]);
  });
});

const raw = { id: "call_1", tool: "review_catalog_item", title: "Review catalog item", status: "pending", reason: "ok", destructive: false, preview: { would: { price: 1 } }, result: null, error: null };

describe("action events", () => {
  it("parses a valid action and rejects malformed ones", () => {
    expect(toAssistantAction(raw)?.status).toBe("pending");
    expect(toAssistantAction({ ...raw, status: "done" })).toBeNull();
    expect(toAssistantAction({ ...raw, id: 3 })).toBeNull();
    expect(toAssistantAction(null)).toBeNull();
    const ev = toStreamEvent({ event: "action", data: JSON.stringify(raw) });
    expect(ev?.type).toBe("action");
  });
  it("upserts an action on a message by id", () => {
    const msg: ChatMessage = { id: "m", role: "assistant", content: "", tools: [], actions: [] };
    const a = toAssistantAction(raw) as AssistantAction;
    const one = upsertAction(msg, a);
    expect(one.actions).toHaveLength(1);
    const two = upsertAction(one, { ...a, status: "applied" });
    expect(two.actions).toHaveLength(1);
    expect(two.actions[0].status).toBe("applied");
  });
});
