/* GET /read/:id?lang=ko[&dl=1] — one finished summary for a signed-in reader,
   as a page or, with dl=1, as a file. The file is sent by the server because
   KakaoTalk's in-app browser can't save the blob: links the owner's app uses.
   next.config.mjs sandboxes this path. */

import { readReader } from "@/lib/auth/reader";
import { getSummaryServer } from "@/lib/summaries-server";
import type { Lang } from "@/lib/types";
import { fileName } from "@/lib/util";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const reader = await readReader();
  if (!reader) return Response.redirect(new URL("/read", req.url), 302);

  const query = new URL(req.url).searchParams;
  const lang = (query.get("lang") ?? "ko") as Lang;
  const { id } = await ctx.params;
  // A malformed id is a database error; to a reader it is just "not found".
  const summary = await getSummaryServer(id).catch(() => null);
  const html =
    summary && reader.churches.includes(summary.church) && Object.hasOwn(summary.docs, lang)
      ? summary.docs[lang]
      : undefined;
  if (!summary || !html) return new Response("요약을 찾을 수 없어요.", { status: 404 });

  const headers = new Headers({
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "private, no-store",
  });
  if (query.has("dl")) {
    const name = encodeURIComponent(fileName(summary, lang)).replace(
      /['()*]/g,
      (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    headers.set(
      "Content-Disposition",
      `attachment; filename="sermon.html"; filename*=UTF-8''${name}`,
    );
  }
  return new Response(html, { headers });
}
