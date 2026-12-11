import { getStaffActor } from "@/lib/auth/staff";
import { draftStreamResponse, type DraftModelParams } from "@/lib/ai/stream-response";
import { promoDraftMessages } from "@/features/promotions/ai";

// Streaming promotion-draft generator: the operator describes a campaign and the
// model proposes the form values (see draftStreamResponse for the stream format).
// Gated like the promotions writes — any role that can open /promotions.

export const dynamic = "force-dynamic";

interface DraftRequestBody extends DraftModelParams {
  topic?: string;
  kind?: string;
  dealCategories?: string[];
}

export async function POST(req: Request) {
  if (!(await getStaffActor("/promotions"))) {
    return new Response("Forbidden", { status: 403 });
  }
  let body: DraftRequestBody;
  try {
    body = (await req.json()) as DraftRequestBody;
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  if (typeof body.topic !== "string" || !body.topic.trim()) {
    return Response.json({ error: "Describe the promotion you want to run." }, { status: 400 });
  }

  const messages = promoDraftMessages({
    topic: body.topic.slice(0, 2000),
    kind: body.kind,
    dealCategories: Array.isArray(body.dealCategories) ? body.dealCategories : undefined,
  });
  return draftStreamResponse(req, messages, body);
}
