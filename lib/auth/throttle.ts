/* Cross-instance brute-force throttle. The bump_auth_attempt SQL function
   keeps a counter per key in Supabase so an attacker can't bypass an
   in-memory limit by hitting a cold Lambda or different Vercel region. */

import { getSupabaseAdmin, withSupabaseRetry } from "../supabase-server";

export const MAX_FAILS = 10;

export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  return (xff ? xff.split(",")[0] : "").trim() || "unknown";
}

export async function bumpAttempt(ip: string): Promise<number> {
  return withSupabaseRetry(async () => {
    const supa = getSupabaseAdmin();
    const { data, error } = await supa.rpc("bump_auth_attempt", { p_ip: ip });
    if (error) throw new Error(error.message);
    return typeof data === "number" ? data : 0;
  });
}

export async function clearAttempt(ip: string): Promise<void> {
  try {
    await withSupabaseRetry(async () => {
      const supa = getSupabaseAdmin();
      await supa.rpc("clear_auth_attempt", { p_ip: ip });
    });
  } catch {
    /* clearing is best-effort */
  }
}
