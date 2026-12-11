import { chatStream } from "./client";
import { AIError, type ChatMessage } from "./types";

// Shared body of a streaming ai-draft route: runs the chat and streams the
// model's tokens to the browser as newline-delimited JSON, so the operator sees
// generation live (including a reasoning model's thinking). No JSON schema on
// purpose: LM Studio applies schema grammar to the *reasoning* stream and traps
// the output (bug #1773), so routes prompt for JSON and the client parses it.

/** The model settings every ai-draft request carries (from the AI settings store). */
export interface DraftModelParams {
  baseUrl?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  ttl?: number;
}

export function draftStreamResponse(req: Request, messages: ChatMessage[], params: DraftModelParams): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      try {
        for await (const delta of chatStream({
          messages,
          baseUrl: params.baseUrl,
          model: params.model || undefined,
          temperature: params.temperature ?? 0.7,
          maxTokens: params.maxTokens,
          ttl: params.ttl,
          // Client abort (Stop) propagates here → cancels the upstream LM request.
          signal: req.signal,
        })) {
          if (delta.reasoning) send({ type: "reasoning", text: delta.reasoning });
          if (delta.content) send({ type: "content", text: delta.content });
        }
        send({ type: "done" });
      } catch (e) {
        send({ type: "error", message: e instanceof AIError ? e.message : "Generation failed." });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
