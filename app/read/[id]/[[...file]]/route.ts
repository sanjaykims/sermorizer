/* GET /read/:id?lang=ko — one finished summary as a page, for a signed-in reader.
   GET /read/:id/<file name>?lang=ko&k=… — the same document as a download.
   The server sends the file because KakaoTalk's in-app browser can't save the
   blob: links the owner's app uses; its name is in the path as well because
   older Android downloaders read it from there. next.config.mjs sandboxes the
   page. */

import { readFileKey, readReader } from "@/lib/auth/reader";
import { getSummaryServer } from "@/lib/summaries-server";
import type { Lang } from "@/lib/types";
import { fileName } from "@/lib/util";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string; file?: string[] }> },
): Promise<Response> {
  const { id, file } = await ctx.params;
  const query = new URL(req.url).searchParams;
  const key = query.get("k");
  const reader = (await readReader()) ?? (file && key ? await readFileKey(key, id) : null);
  if (!reader) {
    // Never a redirect for a download: the sign-in page would be saved as the sermon.
    return file
      ? new Response("다시 로그인해 주세요.", { status: 401 })
      : Response.redirect(new URL("/read", req.url), 302);
  }

  const lang = (query.get("lang") ?? "ko") as Lang;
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
  if (file) {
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
