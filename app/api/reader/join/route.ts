/* POST /api/reader/join — an invited reader chooses their own ID and password.
   The one-time invite is the only way in; there is no open sign-up. */

import { joinWithInvite } from "@/lib/auth/reader";
import { bumpAttempt, clearAttempt, clientIp, MAX_FAILS } from "@/lib/auth/throttle";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<Response> {
  try {
    const { invite, username, password } = (await req.json()) as Record<string, unknown>;
    if (
      typeof invite !== "string" ||
      typeof username !== "string" ||
      typeof password !== "string"
    ) {
      return Response.json({ error: "아이디와 비밀번호를 입력해 주세요." }, { status: 400 });
    }
    const key = `reader:${clientIp(req)}`;
    if ((await bumpAttempt(key)) > MAX_FAILS) {
      return Response.json(
        { error: "여러 번 시도하셨어요. 15분 뒤에 다시 해 주세요." },
        { status: 429 },
      );
    }
    const problem = await joinWithInvite(invite, username, password);
    if (problem) return Response.json({ error: problem }, { status: 400 });
    await clearAttempt(key);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("[sermorizer] reader join failed", e instanceof Error ? e.message : e);
    return Response.json(
      { error: "가입하지 못했어요. 잠시 뒤에 다시 해 주세요." },
      { status: 500 },
    );
  }
}
