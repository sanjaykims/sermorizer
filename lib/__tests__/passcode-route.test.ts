import { describe, expect, it, vi } from "vitest";

const state = { count: 0, verified: 0, sessions: 0 };

vi.mock("@/lib/supabase-server", () => ({ supabaseAdminAvailable: () => true }));
vi.mock("@/lib/auth/server", () => ({
  getAuthConfig: async () => ({ passcode_hash: "h", passcode_salt: "s" }),
  setSessionCookie: async () => void state.sessions++,
}));
vi.mock("@/lib/auth/crypto", () => ({
  verifyPasscode: async (p: string) => (state.verified++, p === "right"),
}));
vi.mock("@/lib/auth/throttle", () => ({
  MAX_FAILS: 10,
  clientIp: () => "ip",
  bumpAttempt: async () => ++state.count,
  clearAttempt: async () => void (state.count = 0),
}));

const { POST } = await import("../../app/api/auth/passcode/route");
const signIn = (passcode: string) =>
  POST(new Request("http://x", { method: "POST", body: JSON.stringify({ passcode }) }));

describe("POST /api/auth/passcode", () => {
  it("refuses even the right passcode after ten misses", async () => {
    for (let i = 0; i < 10; i++) expect((await signIn("wrong")).status).toBe(401);
    expect((await signIn("right")).status).toBe(429);
    expect(state.verified).toBe(10);
    expect(state.sessions).toBe(0);
  });

  it("lets the owner in once the window has reset", async () => {
    state.count = 0;
    expect((await signIn("right")).status).toBe(200);
    expect(state.sessions).toBe(1);
  });
});
