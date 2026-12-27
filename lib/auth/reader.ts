/* Readers: people the owner invited to read and download the summaries of the
   churches listed in their row. They have their own cookie and token kind, so no owner route
   (requireSessionOrUnauthorized) ever accepts a reader, and the row is read on
   every request, so deleting it signs the reader out everywhere at once. */

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { getSupabaseAdmin, withSupabaseRetry } from "../supabase-server";
import { isChurchId } from "../churches";
import type { ChurchId } from "../types";
import { hashPasscode, verifyPasscode } from "./crypto";
import { getAuthConfig } from "./server";
import { signToken, verifyToken } from "./session";

export const READER_COOKIE = "sermorizer_reader";
const READER_TTL_SECONDS = 90 * 24 * 60 * 60; // 90 days

type ReaderRow = {
  id: string;
  churches: string[];
  password_hash: string | null;
  password_salt: string | null;
  password_set_at: string | null;
};
const COLUMNS = "id,churches,password_hash,password_salt,password_set_at";

/** `setAt` ties the session to the password it was made with: a new password
 *  ends every older session. */
type ReaderPayload = { kind: "reader"; id: string; setAt: string };

const inviteHash = (token: string) => createHash("sha256").update(token).digest("hex");
const normalizeUsername = (s: string) => s.trim().toLowerCase();

async function findReader(
  column: "id" | "username",
  value: string,
): Promise<ReaderRow | null> {
  return withSupabaseRetry(async () => {
    const { data, error } = await getSupabaseAdmin()
      .from("sermon_readers")
      .select(COLUMNS)
      .eq(column, value)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data as ReaderRow | null;
  });
}

/** The signed-in reader and the churches they may read, first folder first. */
export async function readReader(): Promise<{ churches: ChurchId[] } | null> {
  const c = (await cookies()).get(READER_COOKIE)?.value;
  if (!c) return null;
  const cfg = await getAuthConfig();
  const payload = verifyToken<ReaderPayload>(cfg.session_secret, c);
  if (!payload || payload.kind !== "reader") return null;
  const row = await findReader("id", payload.id);
  if (!row?.password_set_at || row.password_set_at !== payload.setAt) return null;
  return { churches: row.churches.filter(isChurchId) };
}

async function setReaderCookie(row: ReaderRow): Promise<void> {
  const cfg = await getAuthConfig();
  const token = signToken<ReaderPayload>(
    cfg.session_secret,
    { kind: "reader", id: row.id, setAt: row.password_set_at ?? "" },
    READER_TTL_SECONDS,
  );
  (await cookies()).set(READER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: READER_TTL_SECONDS,
  });
}

export async function clearReaderCookie(): Promise<void> {
  (await cookies()).delete(READER_COOKIE);
}

export async function isInviteOpen(token: string): Promise<boolean> {
  return withSupabaseRetry(async () => {
    const { data, error } = await getSupabaseAdmin()
      .from("sermon_readers")
      .select("id")
      .eq("invite_hash", inviteHash(token))
      .gt("invite_expires_at", new Date().toISOString())
      .maybeSingle();
    if (error) throw new Error(error.message);
    return Boolean(data);
  });
}

/** Spend an invite: set the reader's own ID and password and sign them in.
 *  Returns the message to show, or null when it worked. */
export async function joinWithInvite(
  token: string,
  username: string,
  password: string,
): Promise<string | null> {
  const name = normalizeUsername(username);
  if (!/^[a-z0-9._-]{4,30}$/.test(name)) {
    return "아이디는 영문자, 숫자, 점(.), 밑줄(_), 붙임표(-)로 4~30자까지 쓸 수 있어요.";
  }
  if (password.length < 8 || password.length > 200) {
    return "비밀번호는 8자 이상으로 정해 주세요.";
  }
  const { hash, salt } = await hashPasscode(password);
  const now = new Date().toISOString();
  // One conditional UPDATE, so two people opening the same link can't both win.
  const { data, error } = await getSupabaseAdmin()
    .from("sermon_readers")
    .update({
      username: name,
      password_hash: hash,
      password_salt: salt,
      password_set_at: now,
      invite_hash: null,
      invite_expires_at: null,
    })
    .eq("invite_hash", inviteHash(token))
    .gt("invite_expires_at", now)
    .select(COLUMNS)
    .maybeSingle();
  if (error?.code === "23505") return "이미 쓰고 있는 아이디예요. 다른 아이디로 정해 주세요.";
  if (error) throw new Error(error.message);
  if (!data) return "이미 쓴 링크이거나 기한이 지났어요. 새 초대 링크를 받아 주세요.";
  await setReaderCookie(data as ReaderRow);
  return null;
}

/** Check an ID and password and sign the reader in. */
export async function loginReader(username: string, password: string): Promise<boolean> {
  const row = await findReader("username", normalizeUsername(username));
  if (!row?.password_hash || !row.password_salt) {
    // Same work as a real check, so timing doesn't tell which IDs exist.
    await hashPasscode(password);
    return false;
  }
  if (!(await verifyPasscode(password, row.password_hash, row.password_salt))) return false;
  await setReaderCookie(row);
  return true;
}
