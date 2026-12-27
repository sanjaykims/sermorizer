import { readdirSync } from "node:fs";
import { join as joinPath } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signToken } from "../auth/session";

/**
 * Every API route on disk, called with a reader's token. A route added later is
 * covered without touching this file: it must refuse, or be named in OPEN.
 */

const SECRET = "c2VjcmV0";
const jar = new Map<string, string>();
const touched: string[] = [];

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
}));
vi.mock("next/server", () => ({ after: () => void touched.push("after") }));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    constructor() {
      touched.push("anthropic");
    }
  },
}));
vi.mock("../supabase-server", () => ({
  supabaseAdminAvailable: () => true,
  withSupabaseRetry: <T>(fn: () => Promise<T>) => fn(),
  getSupabaseAdmin: () => ({
    from: (table: string) => {
      if (table !== "auth_config" && table !== "sermon_readers") touched.push(table);
      const row =
        table === "auth_config"
          ? { id: "singleton", session_secret: SECRET, webauthn_user_id: "u", passcode_hash: "aA==", passcode_salt: "aA==" }
          : { id: "r1", churches: ["beautiful", "galilee"], password_set_at: "t" };
      const q: Record<string, unknown> = {
        maybeSingle: async () => ({ data: row, error: null }),
        single: async () => ({ data: row, error: null }),
        then: (done: (v: unknown) => unknown) => done({ data: [], error: null }),
      };
      for (const k of ["select", "eq", "is", "gt", "order", "limit"]) q[k] = () => q;
      for (const k of ["insert", "update", "upsert", "delete"]) {
        q[k] = () => (touched.push(`${k} ${table}`), q);
      }
      return q;
    },
    rpc: async (fn: string) => {
      if (!fn.endsWith("_auth_attempt")) touched.push(fn);
      return { data: 1, error: null };
    },
  }),
}));

/** Reachable without the owner's session by design; checked one by one below. */
const OPEN = new Set([
  "auth/logout",
  "auth/passcode",
  "auth/passkey/login-begin",
  "auth/passkey/login-finish",
  "auth/setup",
  "auth/status",
  "reader/join",
  "reader/login",
]);
const API = joinPath(import.meta.dirname, "../../app/api");
const routes = (readdirSync(API, { recursive: true }) as string[])
  .filter((f) => f.endsWith("route.ts"))
  .map((f) => f.replace(/\/route\.ts$/, ""));

const call = async (route: string, method: string, body: unknown = {}) => {
  const mod = await import(joinPath(API, route, "route.ts"));
  const req = new Request("https://app.test/api", {
    method,
    body: method === "GET" ? undefined : JSON.stringify(body),
  });
  return mod[method](req, { params: Promise.resolve({ id: "x" }) }) as Promise<Response>;
};

beforeEach(() => {
  process.env.ANTHROPIC_API_KEY = "dummy";
  const token = signToken(SECRET, { kind: "reader", id: "r1", setAt: "t" }, 60);
  jar.clear();
  touched.length = 0;
  // In the owner's cookie too: a copied token must not open anything.
  jar.set("sermorizer_reader", token);
  jar.set("sermorizer_session", token);
  jar.set("sermorizer_chal", token);
});

describe("a reader on the owner's routes", () => {
  it("finds every route on disk", () => {
    expect(routes.length > 10).toBe(true);
    for (const r of OPEN) expect(routes).toContain(r);
  });

  for (const route of routes.filter((r) => !OPEN.has(r))) {
    it(`is refused by ${route}`, async () => {
      const mod = await import(joinPath(API, route, "route.ts"));
      const methods = ["GET", "POST", "PUT", "PATCH", "DELETE"].filter((m) => mod[m]);
      expect(methods.length > 0).toBe(true);
      for (const m of methods) expect((await call(route, m)).status).toBe(401);
      expect(touched.join()).toBe("");
    });
  }

  it("gains nothing from the routes that are open", async () => {
    const status = await (await call("auth/status", "GET")).json();
    expect(status.authed).toBe(false);
    touched.length = 0;
    jar.delete("sermorizer_session");
    expect((await call("auth/setup", "POST", { passcode: "123456" })).status).toBe(409);
    expect((await call("auth/passcode", "POST", { passcode: "wrong-one" })).status).toBe(401);
    expect((await call("auth/passkey/login-finish", "POST", { response: {} })).status).toBe(400);
    expect(jar.has("sermorizer_session")).toBe(false);
    expect(touched.join()).toBe("");
  });
});
