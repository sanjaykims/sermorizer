/* POST /api/reader/login — an invited reader signs in with their ID and password. */

import { loginReader } from "@/lib/auth/reader";
import { bumpAttempt, clearAttempt, clientIp, MAX_FAILS } from "@/lib/auth/throttle";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<Response> {
  try {
    const { username, password } = (await req.json()) as Record<string, unknown>;
    if (typeof username !== "string" || typeof password !== "string" || !password) {
      return Response.json({ error: "아이디와 비밀번호를 입력해 주세요." }, { status: 400 });
    }
    // Counted before the check, so once the limit is hit even the right
    // password is refused and guessing can't go on.
    const key = `reader:${clientIp(req)}`;
    if ((await bumpAttempt(key)) > MAX_FAILS) {
      return Response.json(
        { error: "여러 번 시도하셨어요. 15분 뒤에 다시 해 주세요." },
        { status: 429 },
      );
    }
    if (!(await loginReader(username, password.slice(0, 200)))) {
      return Response.json({ error: "아이디나 비밀번호가 맞지 않아요." }, { status: 401 });
    }
    await clearAttempt(key);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("[sermorizer] reader login failed", e instanceof Error ? e.message : e);
    return Response.json(
      { error: "로그인하지 못했어요. 잠시 뒤에 다시 해 주세요." },
      { status: 500 },
    );
  }
}
