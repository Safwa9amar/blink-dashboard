import { getStaffActor } from "@/lib/auth/staff";
import { draftStreamResponse, type DraftModelParams } from "@/lib/ai/stream-response";
import { couponDraftMessages } from "@/features/coupons/ai";

// Streaming coupon-draft generator: the operator describes why a customer gets a
// coupon and the model proposes the custom coupon's values (see
// draftStreamResponse for the stream format). Gated like the coupon writes.

export const dynamic = "force-dynamic";

interface DraftRequestBody extends DraftModelParams {
  topic?: string;
}

export async function POST(req: Request) {
  if (!(await getStaffActor("/coupons"))) {
    return new Response("Forbidden", { status: 403 });
  }
  let body: DraftRequestBody;
  try {
    body = (await req.json()) as DraftRequestBody;
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  if (typeof body.topic !== "string" || !body.topic.trim()) {
    return Response.json({ error: "Describe the coupon you want to issue." }, { status: 400 });
  }

  return draftStreamResponse(req, couponDraftMessages({ topic: body.topic.slice(0, 2000) }), body);
}
