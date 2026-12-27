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
type FilePayload = Omit<ReaderPayload, "kind"> & { kind: "file"; file: string };
export type Reader = { id: string; setAt: string; churches: ChurchId[] };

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

async function verified(
  token: string,
  accepts: (p: ReaderPayload | FilePayload) => boolean,
): Promise<Reader | null> {
  const cfg = await getAuthConfig();
  const p = verifyToken<ReaderPayload | FilePayload>(cfg.session_secret, token);
  if (!p || !accepts(p)) return null;
  const row = await findReader("id", p.id);
  if (!row?.password_set_at || row.password_set_at !== p.setAt) return null;
  return { id: row.id, setAt: p.setAt, churches: row.churches.filter(isChurchId) };
}

/** The signed-in reader and the churches they may read, first folder first. */
export async function readReader(): Promise<Reader | null> {
  const c = (await cookies()).get(READER_COOKIE)?.value;
  return c ? verified(c, (p) => p.kind === "reader") : null;
}

/** A key for one summary's download link. An in-app browser on Android hands a
 *  download to a separate downloader that may not send our cookie, so the link
 *  has to stand on its own. It ends with the reader's access, like a session. */
export async function fileKeys(reader: Reader, files: string[]): Promise<string[]> {
  const { session_secret } = await getAuthConfig();
  const { id, setAt } = reader;
  return files.map((file) =>
    signToken<FilePayload>(session_secret, { kind: "file", id, setAt, file }, 7 * 24 * 60 * 60),
  );
}

export async function readFileKey(key: string, file: string): Promise<Reader | null> {
  return verified(key, (p) => p.kind === "file" && p.file === file);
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
    // Not strict: this cookie is checked while the page itself loads, and a
    // strict one is left out when the link was tapped on another site.
    sameSite: "lax",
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
    return "아이디는 영문자, 숫자, 점(.), 밑줄(_), 하이픈(-)으로 4~30자까지 쓸 수 있어요.";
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
  if (!data) return "이미 사용됐거나 기한이 지난 링크예요. 방금 아이디를 만드셨다면 아래에서 로그인해 주세요.";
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
