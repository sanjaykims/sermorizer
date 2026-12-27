/* POST /api/auth/logout — clear the session cookie, the owner's and a reader's. */

import { clearSessionCookie } from "@/lib/auth/server";
import { clearReaderCookie } from "@/lib/auth/reader";

export const runtime = "nodejs";

export async function POST(): Promise<Response> {
  await clearSessionCookie();
  await clearReaderCookie();
  return Response.json({ ok: true });
}
