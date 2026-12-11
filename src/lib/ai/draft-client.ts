// Client helper for "generate a draft" flows: POSTs to a feature's ai-draft route
// and reads its NDJSON token stream ({type:"reasoning"|"content"|"done"|"error"}),
// reporting tokens for the live view. Resolves with the joined content (the raw
// JSON text — parse it with parseDraftJSON + the feature's normalizer).

export interface DraftStreamOpts {
  url: string;
  body: Record<string, unknown>;
  report: (chunk: { content?: string; reasoning?: string }) => void;
  signal: AbortSignal;
}

/**
 * A dashboard endpoint on whichever surface we're rendered on: the bare /d/… dev
 * URL already includes the prefix; the dashboard subdomain rewrites /x → /d/x.
 */
export function dashUrl(path: string): string {
  const p = typeof window !== "undefined" ? window.location.pathname : "";
  const onD = p === "/d" || p.startsWith("/d/");
  return onD ? `/d/${path}` : `/${path}`;
}

export async function streamDraft(opts: DraftStreamOpts): Promise<string> {
  const res = await fetch(opts.url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    signal: opts.signal,
    body: JSON.stringify(opts.body),
  });
  if (!res.ok || !res.body) {
    const detail = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(detail?.error ?? `Generation failed (${res.status}).`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  let streamError: string | null = null;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const msg = JSON.parse(line) as { type: string; text?: string; message?: string };
      if (msg.type === "reasoning") opts.report({ reasoning: msg.text ?? "" });
      else if (msg.type === "content") {
        content += msg.text ?? "";
        opts.report({ content: msg.text ?? "" });
      } else if (msg.type === "error") streamError = msg.message ?? "Generation failed";
    }
  }
  if (streamError) throw new Error(streamError);
  return content;
}
