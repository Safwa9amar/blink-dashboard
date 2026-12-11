import { hasStaffRole } from "@/lib/auth/staff";
import { createAdminClient } from "@/lib/supabase/admin";

// Serves one photo of a library product to the Image studio from this origin.
// The studio draws photos onto a <canvas>; a photo loaded straight from another
// host (many catalog photos are pasted URLs) would taint the canvas and block
// saving. The URL is read from the product row — never from the request — so
// this cannot be used to fetch arbitrary addresses.

export const dynamic = "force-dynamic";

const MAX_BYTES = 15 * 1024 * 1024;

function isPrivateHost(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "::1" ||
    /^(127|10|0)\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    /^f[cd][0-9a-f]{2}:/.test(h) ||
    /^fe80:/.test(h)
  );
}

export async function GET(req: Request) {
  if (!(await hasStaffRole("super_admin", "commerce_admin"))) {
    return new Response("Forbidden", { status: 403 });
  }
  const params = new URL(req.url).searchParams;
  const id = params.get("product") ?? "";
  const index = Number(params.get("i") ?? "0");
  if (!id || !Number.isInteger(index) || index < 0) return new Response("Bad request", { status: 400 });

  const supabase = await createAdminClient();
  const { data } = await supabase.from("library_products").select("photos").eq("id", id).maybeSingle();
  const photo = (data as { photos?: string[] } | null)?.photos?.[index];
  if (!photo) return new Response("Not found", { status: 404 });

  let url: URL;
  try {
    url = new URL(photo);
  } catch {
    return new Response("Not found", { status: 404 });
  }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || isPrivateHost(url.hostname)) {
    return new Response("This photo's address can't be loaded", { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(url, { signal: AbortSignal.timeout(20_000), redirect: "error" });
  } catch {
    return new Response("Couldn't download the photo", { status: 502 });
  }
  const type = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !type.startsWith("image/")) {
    return new Response("Couldn't download the photo", { status: 502 });
  }
  const bytes = await upstream.arrayBuffer();
  if (bytes.byteLength > MAX_BYTES) return new Response("The photo is too large", { status: 413 });

  return new Response(bytes, {
    headers: { "Content-Type": type, "Cache-Control": "private, no-store" },
  });
}
