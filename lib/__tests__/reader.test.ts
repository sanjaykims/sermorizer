import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * What an invited reader can and cannot reach. The wall between the owner and a
 * reader is the cookie's token kind, and the wall between churches is the check
 * in app/read/[id], so both are exercised through the real routes.
 */

type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};
const jar = new Map<string, string>();

/** Just enough of the Supabase query builder: eq, gt, update, maybeSingle. */
function from(table: string) {
  let rows = db[table] ?? [];
  let patch: Row | null = null;
  const run = () => {
    if (patch) for (const r of rows) Object.assign(r, patch);
    return rows;
  };
  const q = {
    select: () => q,
    order: () => q,
    limit: () => q,
    update: (p: Row) => ((patch = p), q),
    eq: (k: string, v: unknown) => ((rows = rows.filter((r) => r[k] === v)), q),
    gt: (k: string, v: string) => ((rows = rows.filter((r) => String(r[k] ?? "") > v)), q),
    maybeSingle: async () => {
      const [row] = run();
      return { data: row ? { ...row } : null, error: null };
    },
    then: (done: (v: unknown) => unknown) => done({ data: run(), error: null }),
  };
  return q;
}
const attempts = new Map<string, number>();
const client = {
  from,
  rpc: async (fn: string, { p_ip }: { p_ip: string }) => {
    const n = fn === "bump_auth_attempt" ? (attempts.get(p_ip) ?? 0) + 1 : 0;
    attempts.set(p_ip, n);
    return { data: n, error: null };
  },
};

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
}));
vi.mock("../supabase-server", () => ({
  getSupabaseAdmin: () => client,
  supabaseAdminAvailable: () => true,
  withSupabaseRetry: <T>(fn: () => Promise<T>) => fn(),
}));

const INVITE = "test-invite-token";
const post = (body: unknown) =>
  new Request("https://app.test/api", { method: "POST", body: JSON.stringify(body) });
const open = async (id: string, query = "", file?: string[]) => {
  const { GET } = await import("@/app/read/[id]/[[...file]]/route");
  return GET(new Request(`https://app.test/read/${id}${query}`), {
    params: Promise.resolve({ id, file }),
  });
};
const join = async (username: string, password: string) =>
  (await import("@/app/api/reader/join/route")).POST(
    post({ invite: INVITE, username, password }),
  );
const login = async (username: string, password: string) =>
  (await import("@/app/api/reader/login/route")).POST(post({ username, password }));
const invite = async () => {
  const { createHash } = await import("node:crypto");
  Object.assign(db.sermon_readers[0], {
    invite_hash: createHash("sha256").update(INVITE).digest("hex"),
    invite_expires_at: new Date(Date.now() + 60_000).toISOString(),
  });
};

beforeEach(async () => {
  jar.clear();
  attempts.clear();
  db.auth_config = [
    { id: "singleton", session_secret: "c2VjcmV0", webauthn_user_id: "u", passcode_hash: "h" },
  ];
  db.sermon_readers = [{ id: "r1", churches: ["beautiful"] }];
  db.summaries = [
    { id: "mine", church: "beautiful", title: "내 설교", service_date: "2026-12-27", docs: { ko: "<html>mine</html>" }, proofread_parts: { 0: "녹취록" } },
    { id: "other", church: "galilee", title: "남의 설교", docs: { ko: "<html>other</html>" } },
  ];
  await invite();
});

describe("joining and signing in", () => {
  it("lets the invited person choose an ID and password, once", async () => {
    expect((await join("Pastor.1", "long-enough")).status).toBe(200);
    expect(JSON.stringify(db.sermon_readers)).not.toContain("long-enough");
    expect((await open("mine")).status).toBe(200);
    jar.clear();
    expect((await join("someone", "long-enough")).status).toBe(400);
    expect(jar.size).toBe(0);
    expect((await login("pastor.1", "wrong-password")).status).toBe(401);
    expect((await login(" PASTOR.1 ", "long-enough")).status).toBe(200);
    expect((await open("mine")).status).toBe(200);
  });

  it("refuses an expired invite, a short password and a bad ID", async () => {
    expect((await join("pastor", "short")).status).toBe(400);
    expect((await join("목사님", "long-enough")).status).toBe(400);
    db.sermon_readers[0].invite_expires_at = new Date(Date.now() - 1000).toISOString();
    expect((await join("pastor", "long-enough")).status).toBe(400);
    expect(jar.size).toBe(0);
  });

  it("stops guessing after ten tries, even with the right password", async () => {
    await join("pastor", "long-enough");
    jar.clear();
    for (let i = 0; i < 10; i++) expect((await login("pastor", "nope-nope")).status).toBe(401);
    expect((await login("pastor", "long-enough")).status).toBe(429);
    expect(jar.size).toBe(0);
  });

  it("ends signed-in devices when access is removed or the password is reset", async () => {
    await join("pastor", "long-enough");
    const old = jar.get("sermorizer_reader")!;
    await new Promise((r) => setTimeout(r, 5));
    await invite();
    await join("pastor", "another-password");
    expect((await open("mine")).status).toBe(200);
    jar.set("sermorizer_reader", old);
    expect((await open("mine")).status).toBe(302);
    expect((await login("pastor", "long-enough")).status).toBe(401);
    expect((await login("pastor", "another-password")).status).toBe(200);
    db.sermon_readers = [];
    expect((await open("mine")).status).toBe(302);
  });
});

describe("what a reader can reach", () => {
  it("opens and downloads the churches in their row only", async () => {
    await join("pastor", "long-enough");
    const page = await open("mine");
    expect(await page.text()).toBe("<html>mine</html>");
    expect(page.headers.get("Content-Disposition")).toBeNull();
    const file = await open("mine", "?lang=ko", ["x.html"]);
    expect(decodeURIComponent(file.headers.get("Content-Disposition")!)).toContain(
      "2026-12-27-sunday-service-내-설교.html",
    );
    expect((await open("other")).status).toBe(404);
    expect((await open("mine", "?lang=zh")).status).toBe(404);
    expect((await open("mine", "?lang=constructor")).status).toBe(404);
    db.sermon_readers[0].churches = ["beautiful", "galilee"];
    expect((await open("other")).status).toBe(200);
  });

  it("downloads on the link's own key, for that summary and while access lasts", async () => {
    await join("pastor", "long-enough");
    const { fileKeys, readReader } = await import("../auth/reader");
    const reader = (await readReader())!;
    const [key] = await fileKeys(reader, ["mine"]);
    const cookie = jar.get("sermorizer_reader")!;
    jar.clear();
    const get = async (id: string, k: string, file?: string[]) =>
      (await open(id, `?k=${k}`, file)).status;
    expect(await get("mine", key, ["x.html"])).toBe(200);
    expect(await get("mine", key)).toBe(302);
    expect(await get("other", key, ["x.html"])).toBe(401);
    expect(await get("mine", cookie, ["x.html"])).toBe(401);
    jar.set("sermorizer_reader", key);
    expect((await open("mine")).status).toBe(302);
    db.sermon_readers = [];
    expect(await get("mine", key, ["x.html"])).toBe(401);
  });

  it("is refused by the owner's gate, and the owner's cookie is not a reader's", async () => {
    const { requireSessionOrUnauthorized, setSessionCookie } = await import("../auth/server");
    await join("pastor", "long-enough");
    expect((await requireSessionOrUnauthorized())?.status).toBe(401);
    jar.set("sermorizer_session", jar.get("sermorizer_reader")!);
    expect((await requireSessionOrUnauthorized())?.status).toBe(401);

    jar.clear();
    await setSessionCookie();
    expect(await requireSessionOrUnauthorized()).toBeNull();
    jar.set("sermorizer_reader", jar.get("sermorizer_session")!);
    expect((await open("mine")).status).toBe(302);
  });
});
